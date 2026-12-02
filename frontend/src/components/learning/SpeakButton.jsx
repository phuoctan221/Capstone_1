import { Volume2 } from "lucide-react";
import Icon from "../ui/Icon";
import IconButton from "../ui/IconButton";

const supported = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

/**
 * Pronounce an English word with the browser's speech synthesis (no audio files
 * exist in the vocabulary data). Hidden when the browser cannot speak.
 * @param {{ text: string, label?: string, size?: 'sm'|'md' }} props
 */
export default function SpeakButton({ text, label, size = "md" }) {
  if (!supported || !text) return null;
  const speak = () => {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };
  return (
    <IconButton label={label || `Nghe phát âm “${text}”`} size={size} onClick={speak}>
      <Icon as={Volume2} />
    </IconButton>
  );
}
