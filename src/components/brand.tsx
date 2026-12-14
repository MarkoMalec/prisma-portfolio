export function Brand({
  id = "glass",
  onClick,
}: {
  id?: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
}) {
  return (
    <a
      className="brand inline-flex items-center"
      href="#top"
      onClick={onClick}
      aria-label="Prisma home"
    >
      <svg viewBox="0 0 52 46" fill="none" aria-hidden="true">
        <defs>
          <linearGradient
            id={id}
            x1="5"
            x2="46"
            y1="40"
            y2="18"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#f65a4e" />
            <stop offset=".23" stopColor="#ffba48" />
            <stop offset=".48" stopColor="#e4fa73" />
            <stop offset=".63" stopColor="#4ddbb2" />
            <stop offset=".8" stopColor="#43bcff" />
            <stop offset="1" stopColor="#ad7aff" />
          </linearGradient>
        </defs>
        <path
          d="M26 4 48 42H4L26 4Z"
          stroke={"url(#" + id + ")"}
          strokeWidth="5.6"
          strokeLinejoin="round"
        />
      </svg>
      PRISMA
    </a>
  );
}
export function Label({ children }: { children: React.ReactNode }) {
  return <p className="label mono flex items-center">{children}</p>;
}
