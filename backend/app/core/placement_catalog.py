# ==================== PREFERRED DOMAINS ====================

PLACEMENT_DOMAINS = [
    {
        "id": "general",
        "name": "Tiếng Anh tổng quát",
        "name_en": "General English",
        "icon": "languages"
    },
    {
        "id": "technology",
        "name": "Công nghệ thông tin",
        "name_en": "Information Technology",
        "icon": "laptop"
    },
    {
        "id": "business",
        "name": "Kinh doanh - Thương mại",
        "name_en": "Business English",
        "icon": "briefcase"
    },
    {
        "id": "accounting",
        "name": "Kế toán - Kiểm toán",
        "name_en": "Accounting and Auditing",
        "icon": "calculator"
    },
    {
        "id": "finance",
        "name": "Tài chính - Ngân hàng",
        "name_en": "Finance and Banking",
        "icon": "landmark"
    },
    {
        "id": "marketing",
        "name": "Marketing",
        "name_en": "Marketing",
        "icon": "megaphone"
    },
    {
        "id": "healthcare",
        "name": "Y tế - Sức khỏe",
        "name_en": "Healthcare",
        "icon": "stethoscope"
    },
    {
        "id": "education",
        "name": "Giáo dục",
        "name_en": "Education",
        "icon": "graduation-cap"
    },
    {
        "id": "tourism",
        "name": "Du lịch - Khách sạn",
        "name_en": "Tourism and Hospitality",
        "icon": "plane"
    },
    {
        "id": "engineering",
        "name": "Kỹ thuật - Cơ khí",
        "name_en": "Engineering",
        "icon": "settings"
    },
    {
        "id": "law",
        "name": "Luật - Pháp lý",
        "name_en": "Law",
        "icon": "scale"
    },
    {
        "id": "logistics",
        "name": "Logistics - Vận tải",
        "name_en": "Logistics",
        "icon": "truck"
    },
    {
        "id": "architecture",
        "name": "Kiến trúc - Xây dựng",
        "name_en": "Architecture and Construction",
        "icon": "building-2"
    },
    {
        "id": "design",
        "name": "Thiết kế - Nghệ thuật",
        "name_en": "Design and Arts",
        "icon": "palette"
    },
    {
        "id": "environment",
        "name": "Môi trường",
        "name_en": "Environment",
        "icon": "leaf"
    },
    {
        "id": "media",
        "name": "Truyền thông",
        "name_en": "Media and Communication",
        "icon": "globe"
    }
]


# ==================== LEARNING GOALS ====================

PLACEMENT_GOALS = [
    {
        "id": "communication",
        "name": "Giao tiếp với người nước ngoài",
        "name_en": "Daily Communication",
        "icon": "messages-square"
    },
    {
        "id": "travel",
        "name": "Đi du lịch",
        "name_en": "Travel",
        "icon": "plane"
    },
    {
        "id": "work",
        "name": "Phục vụ công việc",
        "name_en": "Work",
        "icon": "briefcase"
    },
    {
        "id": "study",
        "name": "Học tập và nghiên cứu",
        "name_en": "Study and Research",
        "icon": "book-open"
    },
    {
        "id": "exam",
        "name": "Thi IELTS, TOEIC",
        "name_en": "English Exams",
        "icon": "award"
    },
    {
        "id": "study_abroad",
        "name": "Du học",
        "name_en": "Study Abroad",
        "icon": "globe"
    },
    {
        "id": "interview",
        "name": "Phỏng vấn xin việc",
        "name_en": "Job Interview",
        "icon": "users"
    },
    {
        "id": "personal",
        "name": "Phát triển bản thân",
        "name_en": "Personal Development",
        "icon": "target"
    }
]


DOMAIN_IDS = {
    item["id"] for item in PLACEMENT_DOMAINS
}

GOAL_IDS = {
    item["id"] for item in PLACEMENT_GOALS
}