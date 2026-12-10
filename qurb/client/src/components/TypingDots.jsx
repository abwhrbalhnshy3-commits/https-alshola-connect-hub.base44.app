export default function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-qurb"
          style={{ animationDelay: `${index * 120}ms`, animationDuration: '900ms' }}
        />
      ))}
    </span>
  );
}
