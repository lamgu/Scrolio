interface AuthCardProps {
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthCard({ subtitle, children, footer }: AuthCardProps) {
  return (
    <div className="min-h-screen bg-pure-white flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[24px] border border-border-gray bg-pure-white shadow-card p-7 flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="w-16 h-16 rounded-full bg-warm-cream border-2 border-primary-soft p-1">
            <img
              src="/images/scrolio-mascot.png"
              alt="Scrolio Mascot"
              className="w-full h-full rounded-full object-cover"
            />
          </div>
          <div>
            <h1 className="font-headline font-extrabold text-2xl text-primary-indigo tracking-tight">
              scrolio.
            </h1>
            <p className="text-sm font-medium text-muted-ink mt-1">{subtitle}</p>
          </div>
        </div>

        {children}

        {footer && (
          <div className="pt-2 border-t border-border-gray">{footer}</div>
        )}
      </div>
    </div>
  );
}
