import logging
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.models.vocabulary import (
    VocabularyCreate,
    VocabularyUpdate,
    VocabularyOut,
    AIGenerateRequest,
    AIGenerateResponse,
    AIBatchRequest,
    AIBatchResponse,
    AIBatchItem,
)
from app.services import ai_service, vocabulary_service, word_insights
from app.services.auth_service import get_current_user, require_admin

logger = logging.getLogger("uvicorn.error")

router = APIRouter(prefix="/vocabulary", tags=["vocabulary"])
alias_router = APIRouter(prefix="/vocabularies", tags=["vocabulary"])


async def _list(
    topic: str | None,
    level: str | None,
    search: str | None,
    page: int,
    page_size: int,
    domain: str | None,
    user: dict,
    status: str | None = None,
    sort: str | None = None,
    with_state: bool = False,
    with_facets: bool = False,
):
    include_ids = exclude_ids = None
    states = None
    now = datetime.now(timezone.utc)
    if status or with_state:
        states = await word_insights.user_states_by_vocab(user["id"])
    if status == "new":
        exclude_ids = [vid for vid, state in states.items() if word_insights.is_studied(state)]
    elif status:
        include_ids = [vid for vid, state in states.items() if word_insights.word_status(state, now) == status]
    data = await vocabulary_service.list_vocabularies(
        topic=topic,
        level=level,
        search=search,
        page=page,
        page_size=page_size,
        domain=domain,
        sort=sort,
        include_ids=include_ids,
        exclude_ids=exclude_ids,
    )
    if with_state:
        for item in data["items"]:
            item["user_state"] = word_insights.state_summary(states.get(item["id"]), now)
    if with_facets:
        data["facets"] = {
            "domains": await vocabulary_service.domain_counts(
                level=level, search=search, include_ids=include_ids, exclude_ids=exclude_ids
            )
        }
    return data


async def _get(vocab_id: str, _: dict):
    vocab = await vocabulary_service.get_vocabulary(vocab_id)
    if not vocab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    return vocab


StatusFilter = Literal["new", "learning", "due", "mastered"]
SortOption = Literal["newest", "az", "za", "level"]


@router.get("")
async def list_vocabularies(
    topic: str | None = None,
    domain: str | None = None,
    level: str | None = None,
    search: str | None = Query(None, max_length=100),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status_filter: StatusFilter | None = Query(None, alias="status"),
    sort: SortOption | None = None,
    with_state: bool = False,
    with_facets: bool = False,
    user: dict = Depends(get_current_user),
):
    return await _list(
        topic, level, search, page, page_size, domain, user, status_filter, sort, with_state, with_facets
    )


@alias_router.get("")
async def list_vocabularies_alias(
    topic: str | None = None,
    domain: str | None = None,
    level: str | None = None,
    search: str | None = Query(None, max_length=100),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status_filter: StatusFilter | None = Query(None, alias="status"),
    sort: SortOption | None = None,
    with_state: bool = False,
    with_facets: bool = False,
    user: dict = Depends(get_current_user),
):
    return await _list(
        topic, level, search, page, page_size, domain, user, status_filter, sort, with_state, with_facets
    )


@router.get("/{vocab_id}", response_model=VocabularyOut)
async def get_vocabulary(vocab_id: str, user: dict = Depends(get_current_user)):
    return await _get(vocab_id, user)


@alias_router.get("/{vocab_id}", response_model=VocabularyOut)
async def get_vocabulary_alias(vocab_id: str, user: dict = Depends(get_current_user)):
    return await _get(vocab_id, user)


@router.post("", response_model=VocabularyOut, status_code=status.HTTP_201_CREATED)
async def create_vocabulary(
    data: VocabularyCreate, _: dict = Depends(require_admin)
):
    return await vocabulary_service.create_vocabulary(data)


@router.put("/{vocab_id}", response_model=VocabularyOut)
async def update_vocabulary(
    vocab_id: str, data: VocabularyUpdate, _: dict = Depends(require_admin)
):
    vocab = await vocabulary_service.update_vocabulary(vocab_id, data)
    if not vocab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    return vocab


@router.delete("/{vocab_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_vocabulary(vocab_id: str, _: dict = Depends(require_admin)):
    deleted = await vocabulary_service.delete_vocabulary(vocab_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")


@router.post("/ai-generate", response_model=AIGenerateResponse)
async def ai_generate(data: AIGenerateRequest, _: dict = Depends(get_current_user)):
    try:
        return await ai_service.generate_vocabulary(
            word=data.word, target_language=data.target_language
        )
    except Exception as exc:
        logger.exception("AI generation failed cho word=%r", data.word)
        detail = f"{type(exc).__name__}: {exc}".strip().rstrip(":")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI generation failed - {detail}",
        )


@router.post("/ai-generate-batch", response_model=AIBatchResponse)
async def ai_generate_batch(data: AIBatchRequest, _: dict = Depends(require_admin)):
    """Generate and optionally save shared vocabulary (admin only)."""
    words = [w.strip() for w in data.words if w and w.strip()]
    from_user = bool(words)

    if not words:
        try:
            words = await ai_service.suggest_words(data.topic, data.level, data.count)
        except Exception as exc:
            logger.exception("AI suggest failed cho topic=%r", data.topic)
            detail = f"{type(exc).__name__}: {exc}".strip().rstrip(":")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"AI goi y that bai - {detail}",
            )
        if not words:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="AI khong goi y duoc tu nao cho chu de nay.",
            )

    if not from_user:
        words = words[: data.count]

    logger.info("AI batch: xu ly %s tu (topic=%s level=%s)", len(words), data.topic, data.level)

    results = await ai_service.generate_vocabulary_batch(
        words, topic=data.topic, level=data.level
    )

    items: list[AIBatchItem] = []
    payload: list[dict] = []
    for result in results:
        if not result["ok"] or not result["data"]:
            items.append(AIBatchItem(word=result["word"], ok=False, error=result["error"]))
            continue
        try:
            validated = AIGenerateResponse(**result["data"])
        except Exception as exc:
            items.append(
                AIBatchItem(
                    word=result["word"],
                    ok=False,
                    error=f"Du lieu AI khong hop le: {exc}"[:300],
                )
            )
            continue
        items.append(AIBatchItem(word=result["word"], ok=True, data=validated))
        payload.append(validated.model_dump())

    saved = 0
    if data.save and payload:
        outcome = await vocabulary_service.create_vocabularies_bulk(payload)
        saved = outcome["saved"]
        logger.info("AI batch: da luu %s tu", saved)

    if items and not any(i.ok for i in items):
        first_error = items[0].error or "Khong ro ly do"
        if "AIQuotaError" in first_error:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=first_error,
            )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI batch that bai - {first_error}"[:400],
        )

    return AIBatchResponse(
        requested=len(items),
        succeeded=sum(1 for i in items if i.ok),
        failed=sum(1 for i in items if not i.ok),
        saved=saved,
        items=items,
    )
