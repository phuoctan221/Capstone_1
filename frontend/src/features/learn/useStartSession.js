import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createSession } from "../../services/learningService";
import { useToast } from "../../components/ui/Toast";
import { normalizeApiError } from "../../lib/errors";

const SESSION_ERRORS = {
  "No exercise items available for this lesson": "Bài học này chưa có câu hỏi. Chọn bài khác hoặc báo quản trị viên.",
  "No exercise items available for these words": "Các từ này chưa có câu hỏi luyện tập. Hãy ôn bằng thẻ ghi nhớ.",
  "Lesson does not have enough words for exercises": "Bài học chưa đủ từ để tạo phiên học.",
};

/**
 * Create a learning session and open the exercise screen.
 * @returns {{ start: (options: object, meta?: {title?: string, subtitle?: string, returnTo?: string}) => Promise<void>, starting: boolean }}
 */
export function useStartSession() {
  const navigate = useNavigate();
  const toast = useToast();
  const [starting, setStarting] = useState(false);

  const start = useCallback(
    async (options, meta = {}) => {
      if (starting) return;
      setStarting(true);
      try {
        const session = await createSession(options);
        navigate(`/learn/session/${session.session_id}`, { state: { session, meta } });
      } catch (error) {
        const normalized = normalizeApiError(error);
        toast.show({
          tone: "bad",
          title: "Chưa bắt đầu được phiên học",
          message: SESSION_ERRORS[normalized.detail] || normalized.message,
        });
      } finally {
        setStarting(false);
      }
    },
    [navigate, starting, toast],
  );

  return { start, starting };
}
