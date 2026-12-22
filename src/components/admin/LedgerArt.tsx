export default function LedgerArt({ className }: { className?: string }) {
 return (
  <svg className={className} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
   <g fill="none" stroke="currentColor" strokeWidth="1.2">
    <circle cx="60" cy="60" r="56" />
    <circle cx="60" cy="60" r="50.5" strokeDasharray="1.4 3.6" />
    {Array.from({ length: 16 }, (_, i) => (
     <path key={i} transform={`rotate(${i * 22.5} 60 60)`} d="M60 11 C 66.5 21, 66.5 30, 60 39 C 53.5 30, 53.5 21, 60 11 Z" />
    ))}
    <circle cx="60" cy="60" r="21.5" />
    <circle cx="60" cy="60" r="18" strokeDasharray="2 2.4" />
   </g>
   <text
    x="60" y="66.5" textAnchor="middle" fill="currentColor"
    fontFamily="Georgia, 'Times New Roman', serif" fontWeight="700" fontSize="17.5" letterSpacing="0.4"
   >RO</text>
  </svg>
 );
}
