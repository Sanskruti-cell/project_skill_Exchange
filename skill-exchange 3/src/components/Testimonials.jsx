// frontend/src/components/Testimonials.jsx
import { useRef, useEffect, useState } from 'react';
import { Star, Quote } from 'lucide-react';

const testimonials = [
  { name: 'Anika Sharma',  role: 'React Developer',      rating: 5, text: 'Train The Buddy helped me find a Python mentor in minutes. Taught React in return — best skill swap ever!', avatar: 'A' },
  { name: 'Raj Patel',     role: 'Data Science Student',  rating: 5, text: 'I learned SQL from a pro while teaching them Figma. This platform is a game-changer for students.', avatar: 'R' },
  { name: 'Meghna Das',    role: 'UI/UX Designer',        rating: 4, text: 'Found my perfect skill-exchange partner within a day. The matching system is incredibly accurate.', avatar: 'M' },
  { name: 'Aryan Singh',   role: 'Backend Engineer',      rating: 5, text: 'Exchanged Node.js lessons for Machine Learning knowledge. Saved thousands in course fees!', avatar: 'A' },
  { name: 'Preethi Kumar', role: 'Marketing Specialist',  rating: 5, text: 'I host weekly marketing sessions and get to learn coding in return. The live classes feature is amazing.', avatar: 'P' },
  { name: 'Kabir Mehta',   role: 'Freelance Developer',   rating: 4, text: 'Connected with 5 users in my first week. Super smooth experience. Highly recommend to every student.', avatar: 'K' },
  { name: 'Zara Khan',     role: 'Communication Coach',   rating: 5, text: 'I teach public speaking and learn technical skills in return. This is the future of learning!', avatar: 'Z' },
  { name: 'Dev Trivedi',   role: 'ML Engineer',           rating: 5, text: 'The trust system makes me feel safe. Only connected with verified, genuine learners.', avatar: 'D' },
  { name: 'Tanvi Joshi',   role: 'Graphic Designer',      rating: 4, text: 'Photoshop for Python — best trade I ever made. The matching algorithm knew exactly who I needed.', avatar: 'T' },
  { name: 'Nikhil Bose',   role: 'Full Stack Developer',  rating: 5, text: 'Joined a live class, made a connection, and now we meet every week to exchange skills.', avatar: 'N' },
];

function Card({ t }) {
  return (
    <div className="flex-shrink-0 w-72 card p-5 mx-3 select-none">
      <Quote size={18} className="text-brand-200 mb-3" />
      <p className="text-slate-600 text-sm leading-relaxed mb-4 line-clamp-3">{t.text}</p>
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-brand-400 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
          {t.avatar}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-slate-800 text-sm truncate">{t.name}</p>
          <p className="text-xs text-slate-400 truncate">{t.role}</p>
        </div>
        <div className="flex gap-0.5 flex-shrink-0">
          {[...Array(5)].map((_, i) => (
            <Star key={i} size={11} fill={i < t.rating ? 'currentColor' : 'none'}
              className={i < t.rating ? 'text-amber-400' : 'text-slate-300'} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Testimonials() {
  const trackRef = useRef(null);
  const posRef   = useRef(0);
  const pauseRef = useRef(false);

  const items = [...testimonials, ...testimonials];

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const half  = track.scrollWidth / 2;
    let animId;

    const tick = () => {
      if (!pauseRef.current) {
        posRef.current += 0.5;
        if (posRef.current >= half) posRef.current = 0;
        track.style.transform = `translateX(-${posRef.current}px)`;
      }
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <section className="py-10 overflow-hidden bg-slate-50">
      <div className="px-6 mb-6 text-center">
        <h2 className="font-display font-bold text-2xl text-slate-900 mb-1">What our community says</h2>
        <p className="text-slate-500 text-sm">Real stories from real skill exchangers</p>
      </div>

      <div className="relative"
        onMouseEnter={() => { pauseRef.current = true; }}
        onMouseLeave={() => { pauseRef.current = false; }}>
        <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-slate-50 to-transparent z-10 pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-slate-50 to-transparent z-10 pointer-events-none" />
        <div ref={trackRef} className="flex" style={{ willChange: 'transform' }}>
          {items.map((t, i) => <Card key={i} t={t} />)}
        </div>
      </div>
    </section>
  );
}
