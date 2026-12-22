import "./globals.css";
import { applyAccentScript } from "@/lib/theme/accent-script";
import type { Metadata, Viewport } from "next";
import { Doto, Instrument_Sans, Instrument_Serif } from "next/font/google";
import { Toaster } from "react-hot-toast";
import AuthProvider from "@/providers/auth-provider";
import SocketProvider from "@/providers/socket-provider";
import MotionProvider from "@/components/motion-provider";
import TitleTooltips from "@/components/ui/title-tooltips";

//
// Interface and messages
//
const instrument = Instrument_Sans({
    subsets: ["latin"],
    variable: "--font-ui",
});

//
// Names of living things: Drifts, Relics, Replay chapters
//
const serif = Instrument_Serif({
    subsets: ["latin"],
    weight: "400",
    style: ["normal", "italic"],
    variable: "--font-serif-ui",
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

//
// Fill the whole screen on phones with a notch; safe areas are padded
//
export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    // Android: the on-screen keyboard shrinks the page, so the composer stays above it
    interactiveWidget: "resizes-content",
    themeColor: [
        { media: "(prefers-color-scheme: dark)", color: "#0b090a" },
        { media: "(prefers-color-scheme: light)", color: "#f1e7c6" },
    ],
};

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
            className={`${instrument.variable} ${serif.variable} ${doto.variable}`}
            suppressHydrationWarning
        >
            <head>
                <script dangerouslySetInnerHTML={{ __html: applyTheme + applyAccentScript }} />
            </head>
            <body className="font-sans antialiased">
                <MotionProvider>
                    <AuthProvider>
                        <SocketProvider>{children}</SocketProvider>
                    </AuthProvider>
                </MotionProvider>
                <TitleTooltips />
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
