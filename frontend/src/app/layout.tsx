import "./globals.css";
import type { Metadata } from "next";
import { Doto, Schibsted_Grotesk } from "next/font/google";
import { Toaster } from "react-hot-toast";
import AuthProvider from "@/providers/auth-provider";
import SocketProvider from "@/providers/socket-provider";

const schibsted = Schibsted_Grotesk({
    subsets: ["latin"],
    variable: "--font-schibsted",
});

//
// Dot-matrix face, for the wordmark only
//
const doto = Doto({
    subsets: ["latin"],
    weight: "900",
    variable: "--font-doto",
});

//
// Runs before the first paint, so the page never flashes the wrong theme
//
const applyTheme = `try {
    const saved = localStorage.getItem("theme");
    const dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", dark);
} catch {}`;

export const metadata: Metadata = {
    title: "Orvexa",
    description: "Group and direct messaging in real time",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html
            lang="en"
            className={`${schibsted.variable} ${doto.variable}`}
            suppressHydrationWarning
        >
            <head>
                <script dangerouslySetInnerHTML={{ __html: applyTheme }} />
            </head>
            <body className="font-sans antialiased">
                <AuthProvider>
                    <SocketProvider>{children}</SocketProvider>
                </AuthProvider>
                <Toaster
                    position="top-center"
                    toastOptions={{
                        style: {
                            background: "var(--popover)",
                            color: "var(--foreground)",
                            border: "1px solid var(--border)",
                            fontSize: "0.875rem",
                        },
                    }}
                />
            </body>
        </html>
    );
}
