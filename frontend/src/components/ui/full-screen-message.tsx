export default function FullScreenMessage({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <main className="dotted flex h-dvh items-center justify-center p-6 text-center text-sm text-muted-foreground">
            <div className="max-w-sm">{children}</div>
        </main>
    );
}
