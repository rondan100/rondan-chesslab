import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rondan ChessLab — Análise Estatística & Treino de Cálculo Profundo",
  description:
    "Laboratório pessoal de xadrez integrado ao Chess.com com análise Stockfish WASM, estatísticas por abertura ECO e treino de cálculo multi-lances inspirado no ChessRiddle.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090c11",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="font-sans antialiased selection:bg-emerald-500/30 selection:text-emerald-100">
        {children}
      </body>
    </html>
  );
}
