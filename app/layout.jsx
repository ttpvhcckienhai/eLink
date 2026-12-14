import "./style.css";
export const metadata = {
  title: "eLink | Quản lý liên kết nội bộ",
  description: "Quản lý liên kết an toàn",
  robots: { index: false, follow: false },
};
export default function Layout({ children }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
