import "./globals.css";
import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { Toaster } from "react-hot-toast";
import AuthProvider from "@/providers/auth-provider";
import SocketProvider from "@/providers/socket-provider";

const schibsted = Schibsted_Grotesk({
    subsets: ["latin"],
    variable: "--font-schibsted",
});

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
        <html lang="en" className={schibsted.variable}>
            <body className="font-sans antialiased">
                <AuthProvider>
                    <SocketProvider>{children}</SocketProvider>
                </AuthProvider>
                <Toaster
                    position="top-center"
                    toastOptions={{
                        style: {
                            background: "var(--panel)",
                            color: "var(--ink)",
                        },
                    }}
                />
            </body>
        </html>
    );
}
