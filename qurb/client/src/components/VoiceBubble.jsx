import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { getServerUrl } from '../lib/config';

const two = (value) => String(value).padStart(2, '0');
const clock = (seconds) => `${two(Math.floor(seconds / 60))}:${two(Math.floor(seconds % 60))}`;

const BARS = [8, 14, 20, 11, 17, 24, 13, 9, 19, 12, 22, 15, 10, 18, 14, 21];

export default function VoiceBubble({ message, mine = false }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);

  const total = Number(message.duration) || 0;
  const progress = total > 0 ? Math.min(1, current / total) : 0;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    const onTime = () => setCurrent(audio.currentTime || 0);
    const onEnd = () => {
      setPlaying(false);
      setCurrent(0);
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnd);
    };
  }, []);

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    try {
      await audio.play();
      setPlaying(true);
    } catch (error) {
      setPlaying(false);
    }
  };

  return (
    <div className="flex min-w-[168px] items-center gap-2.5">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'إيقاف الرسالة الصوتية' : 'تشغيل الرسالة الصوتية'}
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition active:scale-95 ${
          mine ? 'bg-ink-950/20 text-ink-950' : 'bg-qurb text-ink-950'
        }`}
      >
        {playing ? <Pause size={16} /> : <Play size={16} className="-scale-x-100" />}
      </button>

      <div className="flex flex-1 items-center gap-[3px]">
        {BARS.map((height, index) => {
          const active = index / BARS.length <= progress;
          return (
            <span
              key={index}
              style={{ height, opacity: active ? 1 : 0.35 }}
              className={`w-[3px] shrink-0 rounded-full ${mine ? 'bg-ink-950' : 'bg-qurb'}`}
            />
          );
        })}
      </div>

      <span className={`shrink-0 text-[11px] tabular-nums ${mine ? 'text-ink-950/70' : 'text-slate-400'}`}>
        {playing || current > 0 ? clock(current) : clock(total)}
      </span>

      <audio ref={audioRef} src={`${getServerUrl()}${message.mediaUrl}`} preload="metadata" />
    </div>
  );
}
