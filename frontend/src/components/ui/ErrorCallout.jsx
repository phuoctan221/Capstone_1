import { RotateCw } from "lucide-react";
import Callout from "./Callout";
import Button from "./Button";
import Icon from "./Icon";

/**
 * Load error with a retry button (brief §5.7: say what happened and how to fix it).
 * @param {{ error: {message: string}|null, onRetry?: () => void, title?: string }} props
 */
export default function ErrorCallout({ error, onRetry, title = "Không tải được dữ liệu", className }) {
  if (!error) return null;
  return (
    <Callout
      tone="bad"
      live
      title={title}
      className={className}
      action={
        onRetry && (
          <Button size="sm" variant="secondary" iconLeft={<Icon as={RotateCw} size={14} />} onClick={onRetry}>
            Thử lại
          </Button>
        )
      }
    >
      {error.message}
    </Callout>
  );
}
