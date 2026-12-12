import "@fontsource-variable/dm-sans/index.css";
import "./globals.css";
import { Notices } from "@/components/ui";
export const metadata = {
  title: "Formlet — Forms & surveys",
  description: "Build conversational forms, share them and explore responses.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Notices />
      </body>
    </html>
  );
}
