import { Link } from "react-router-dom";
import GameIcon from "../components/GameIcon";
import { useAuth } from "../hooks/useAuth";
import { readBest } from "../utils/matchGame";
import "./GamesPage.css";

export default function GamesPage() {
  const user = useAuth();
  const best = readBest(user?.id);
  const games = [
    { to: "/games/story", icon: "book", title: "AI Story", text: "Đọc truyện chứa những từ bạn đã học rồi trả lời câu hỏi.", note: "" },
    { to: "/games/match", icon: "link", title: "Nối từ", text: "Ghép từ tiếng Anh với nghĩa tiếng Việt trước khi hết giờ.", note: best ? `Kỷ lục: ${best.matched}/${best.total} · ${best.seconds}s` : "Chưa có kỷ lục" },
  ];
  return (
    <div className="sv-page">
      <div className="sv-page-heading"><div><span className="sv-eyebrow">HỌC MÀ CHƠI</span><h1>Game học tiếng Anh</h1><p>Chọn một trò chơi để ôn lại từ đã học.</p></div></div>
      <div className="sv-games-grid">
        {games.map((game) => (
          <Link key={game.to} to={game.to} className="sv-game-tile">
            <span className="sv-game-icon"><GameIcon name={game.icon} size={28} /></span>
            <h2>{game.title}</h2>
            <p>{game.text}</p>
            <div className="sv-game-foot"><small>{game.note}</small><b>Chơi →</b></div>
          </Link>
        ))}
      </div>
    </div>
  );
}
