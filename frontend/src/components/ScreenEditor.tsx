import { Check } from "lucide-react";
import { Screen } from "@/lib/types";
import { Continue } from "./questions";

export default function ScreenEditor({
  welcome,
  screen,
  formTitle,
  update,
}: {
  welcome: boolean;
  screen: Screen;
  formTitle: string;
  update: (screen: Screen) => void;
}) {
  return (
    <div className="editContent endScreen">
      {!welcome && (
        <span className="check">
          <Check size={38} />
        </span>
      )}
      <textarea
        className="editHeading"
        rows={1}
        maxLength={500}
        aria-label="Screen title"
        placeholder={welcome ? formTitle : "Thank you!"}
        value={screen.title}
        onChange={(e) => update({ ...screen, title: e.target.value })}
      />
      <textarea
        className="editDesc"
        rows={1}
        maxLength={2000}
        aria-label="Screen description"
        placeholder="Add a description (optional)"
        value={screen.description}
        onChange={(e) => update({ ...screen, description: e.target.value })}
      />
      {welcome && (
        <div inert>
          <Continue text="Start" action={() => {}} />
        </div>
      )}
    </div>
  );
}
