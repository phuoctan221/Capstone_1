import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import GameIcon from "../components/GameIcon";
import { PageLoading } from "../components/PageState";
import { useAuth } from "../hooks/useAuth";
import { MIN_PAIRS, PAIR_COUNT, PENALTY_MS, ROUND_MS, SAMPLE_WORDS, pickRound, saveBest, shuffle, usableWords } from "../utils/matchGame";
import "./GamesPage.css";

function buildRound(pool, previousIds) {
  const pairs = pickRound(pool, previousIds);
  const words = shuffle(pairs.map((item) => ({ key: `w-${item.id}`, pairId: item.id, side: "word", text: item.word })));
  const meanings = shuffle(pairs.map((item) => ({ key: `m-${item.id}`, pairId: item.id, side: "meaning", text: item.meaning })));
  // Laid out row by row: English on the left, Vietnamese on the right.
  return { pairs, tiles: words.flatMap((tile, index) => [tile, meanings[index]]) };
}

export default function MatchGamePage() {
  const user = useAuth();
  const [source, setSource] = useState({ loading: true, pool: [], sample: false, failed: false });
  const [round, setRound] = useState(null);
  const [picked, setPicked] = useState(null);
  const [matched, setMatched] = useState([]);
  const [wrong, setWrong] = useState([]);
  const [missed, setMissed] = useState([]);
  const [mistakes, setMistakes] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_MS);
  const [result, setResult] = useState(null);
  const deadline = useRef(0);
  const startedAt = useRef(0);
  const flash = useRef(null);
  const lastRound = useRef([]);

  useEffect(() => {
    const controller = new AbortController();
    const useSample = (failed) => setSource({ loading: false, pool: SAMPLE_WORDS, sample: true, failed });
    api.get("/games/story/match-words", { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      const pool = usableWords(data);
      if (pool.length >= MIN_PAIRS) setSource({ loading: false, pool, sample: false, failed: false });
      else useSample(false);
    }).catch(() => { if (!controller.signal.aborted) useSample(true); });
    return () => { controller.abort(); clearTimeout(flash.current); };
  }, []);

  const playing = Boolean(round) && !result;

  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => setTimeLeft(Math.max(0, deadline.current - Date.now())), 100);
    return () => clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    if (!playing) return;
    const allMatched = matched.length === round.pairs.length;
    if (!allMatched && timeLeft > 0) return;
    const outcome = { matched: matched.length, total: round.pairs.length, seconds: Math.round(Math.min(ROUND_MS, Date.now() - startedAt.current) / 1000) };
    setResult({ ...outcome, allMatched, record: saveBest(user?.id, outcome) });
  }, [playing, matched, timeLeft, round, user?.id]);

  const start = () => {
    clearTimeout(flash.current);
    startedAt.current = Date.now();
    deadline.current = startedAt.current + ROUND_MS;
    const next = buildRound(source.pool, lastRound.current);
    lastRound.current = next.pairs.map((item) => item.id);
    setRound(next);
    setPicked(null); setMatched([]); setWrong([]); setMissed([]); setMistakes(0); setResult(null); setTimeLeft(ROUND_MS);
  };

  const choose = (tile) => {
    if (!playing || wrong.length || matched.includes(tile.pairId)) return;
    if (!picked || picked.side === tile.side) {
      setPicked(picked?.key === tile.key ? null : tile);
      return;
    }
    if (picked.pairId === tile.pairId) {
      setMatched((old) => [...old, tile.pairId]);
    } else {
      setMistakes((value) => value + 1);
      setMissed((old) => [...new Set([...old, picked.pairId, tile.pairId])]);
      deadline.current -= PENALTY_MS;
      setTimeLeft(Math.max(0, deadline.current - Date.now()));
      setWrong([picked.key, tile.key]);
      flash.current = setTimeout(() => setWrong([]), 500);
    }
    setPicked(null);
  };

  if (source.loading) return <PageLoading label="Đang tải từ đã học..." />;

  const seconds = Math.ceil(timeLeft / 1000);
  const review = result ? round.pairs.filter((item) => missed.includes(item.id) || !matched.includes(item.id)) : [];

  return (
    <div className={`sv-page sv-match-page${playing ? " sv-match-playing" : ""}`}>
      <div className="sv-page-heading"><div><span className="sv-eyebrow">GAME</span><h1>Nối từ</h1><p>Ghép từ tiếng Anh với nghĩa tiếng Việt trước khi hết giờ.</p></div><Link to="/games" className="sv-btn sv-btn-outline">← Tất cả game</Link></div>

      {!round && (
        <section className="sv-match-panel">
          <span className="sv-match-badge"><GameIcon name="link" size={32} /></span>
          <h2>Sẵn sàng chưa?</h2>
          <p>Bấm một từ tiếng Anh rồi bấm nghĩa tiếng Việt của nó.</p>
          <dl className="sv-match-stats">
            <div><dt>Cặp từ</dt><dd>{Math.min(PAIR_COUNT, source.pool.length)}</dd></div>
            <div><dt>Thời gian</dt><dd>{ROUND_MS / 1000}s</dd></div>
            <div><dt>Nối sai</dt><dd>−{PENALTY_MS / 1000}s</dd></div>
          </dl>
          {source.sample && <p className="sv-match-note">{source.failed ? "Chưa tải được từ đã học, bạn đang chơi bộ từ mẫu." : `Bạn chưa đủ ${MIN_PAIRS} từ đã học nên đang chơi bộ từ mẫu.`}</p>}
          <div className="sv-match-actions"><button type="button" className="sv-btn sv-btn-primary" onClick={start}>Bắt đầu</button></div>
        </section>
      )}

      {result && (
        <section className="sv-match-panel" role="status">
          <span className="sv-match-badge"><GameIcon name={result.allMatched ? "trophy" : "clock"} size={32} /></span>
          <h2>{result.allMatched ? "Hoàn thành!" : "Hết giờ!"}</h2>
          {result.record && <p className="sv-match-record">Kỷ lục mới</p>}
          <dl className="sv-match-stats">
            <div><dt>Cặp đúng</dt><dd>{result.matched}/{result.total}</dd></div>
            <div><dt>Thời gian</dt><dd>{result.seconds}s</dd></div>
            <div><dt>Lần sai</dt><dd>{mistakes}</dd></div>
          </dl>
          {review.length > 0 && <>
            <h3 className="sv-match-subtitle">Từ cần xem lại</h3>
            <ul className="sv-match-review">{review.map((item) => <li key={item.id}><strong>{item.word}</strong><span>{item.meaning}</span></li>)}</ul>
          </>}
          <div className="sv-match-actions"><button type="button" className="sv-btn sv-btn-primary" onClick={start}>Chơi lại</button><Link to="/games" className="sv-btn sv-btn-outline">Về danh sách game</Link></div>
        </section>
      )}

      {playing && (
        <div className="sv-match-bar">
          <div className={`sv-match-time${seconds <= 10 ? " is-low" : ""}`} role="timer" aria-label={`Còn ${seconds} giây`}><GameIcon name="clock" size={20} />{seconds}s<div><span style={{ width: `${(timeLeft / ROUND_MS) * 100}%` }} /></div></div>
          <span className="sv-match-chip">Đúng <b>{matched.length}/{round.pairs.length}</b></span>
          <span className="sv-match-chip">Sai <b>{mistakes}</b></span>
        </div>
      )}

      {playing && (
        <div className="sv-match-grid">
          <span className="sv-match-head">Tiếng Anh</span>
          <span className="sv-match-head">Tiếng Việt</span>
          {round.tiles.map((tile) => {
            const order = matched.indexOf(tile.pairId);
            const done = order >= 0;
            const selected = picked?.key === tile.key;
            const isWrong = wrong.includes(tile.key);
            // A tile stays white until clicked; each pair being matched gets the next color.
            const color = done ? order : selected ? matched.length : null;
            const state = done ? " is-matched" : isWrong ? " is-wrong" : selected ? " is-selected" : "";
            return <button key={tile.key} type="button" lang={tile.side === "word" ? "en" : "vi"} className={`sv-match-tile is-${tile.side}${state}${color === null ? "" : ` sv-color-${color % PAIR_COUNT}`}`} disabled={done} aria-pressed={selected} data-pair={tile.pairId} onClick={() => choose(tile)}>{tile.text}{done && <span className="sv-match-check" aria-label="đã nối">✓</span>}</button>;
          })}
        </div>
      )}
    </div>
  );
}
