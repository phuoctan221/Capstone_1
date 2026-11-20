const API_BASE_URL = "http://localhost:8001";


// Hàm xử lý yêu cầu API
async function placementRequest(
    endpoint,
    method = "GET",
    data = null,
    token
) {
    if (!token) {
        throw new Error("Bạn chưa đăng nhập.");
    }

    const options = {
        method: method,
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        }
    };

    if (data !== null) {
        options.body = JSON.stringify(data);
    }

    const response = await fetch(
        `${API_BASE_URL}${endpoint}`,
        options
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            typeof result.detail === "string"
                ? result.detail
                : "Không thể xử lý yêu cầu."
        );
    }

    return result;
}


// 1. Bắt đầu bài kiểm tra
export async function startPlacementTest(
    token,
    preferences = {}
) {
    return placementRequest(
        "/placement/start",
        "POST",
        {
            domains: preferences.domains || [],
            goals: preferences.goals || []
        },
        token
    );
}


// 2. Nộp bài kiểm tra
export async function submitPlacementTest(
    testId,
    answers,
    token
) {
    return placementRequest(
        "/placement/submit",
        "POST",
        {
            test_id: testId,
            answers: answers
        },
        token
    );
}


// 3. Lấy lịch sử kiểm tra
export async function getPlacementHistory(token) {
    return placementRequest(
        "/placement/history",
        "GET",
        null,
        token
    );
}


// 4. Tạo câu hỏi bằng AI (Admin)
export async function generatePlacementQuestions(
    level,
    count,
    token
) {
    return placementRequest(
        "/placement/generate",
        "POST",
        {
            level: level,
            count: count
        },
        token
    );
}
export async function getPlacementCatalog(token) {
    return placementRequest(
        "/placement/catalog",
        "GET",
        null,
        token
    );
}

export async function savePlacementProgress(
    testId,
    answers,
    currentIndex,
    revision,
    token
) {
    return placementRequest(
        "/placement/progress",
        "PUT",
        {
            test_id: testId,
            answers: answers,
            current_index: currentIndex,
            revision: revision
        },
        token
    );
}

export async function getActivePlacementTest(token) {
    return placementRequest(
        "/placement/active",
        "GET",
        null,
        token
    );
}