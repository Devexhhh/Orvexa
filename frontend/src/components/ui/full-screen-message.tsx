export default function FullScreenMessage({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <main className="flex h-dvh items-center justify-center p-6 text-center text-muted">
            <div className="max-w-sm">{children}</div>
        </main>
    );
}
