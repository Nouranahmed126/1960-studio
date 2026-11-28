import Link from 'next/link';
import './reference-hub.css';
import './behind-the-scenes-card.css';
import Ribbons from './reference-ribbons';
import ScreenplaySection from './screenplay-section';

const destinations = [
 {href:'/timeline', label:'Timeline', desc:'Studio updates and crew activity', icon:'timeline'},
 {href:'/assignments', label:'Assignments', desc:'Tasks, deadlines and progress', icon:'assignments'},
 {href:'/submissions', label:'Quick Submit', desc:'Send files, voice notes or written work', icon:'submit'},
 {href:'/honor-board', label:'Film Stars & Honors', desc:'Meet the crew and celebrate achievements', icon:'honors'},
 {href:'/dashboard', label:'My Account', desc:'Your profile and personal submissions', icon:'account'},
];

export default function Home(){
 return <main className="reference-hub" dir="ltr">
  <header className="reference-frame reference-hero" aria-label="Plateau Crew Hub">
   <img
    className="reference-banner-image"
    src="/plateau-crew-hub-hero-reference.jpg"
    alt="Plateau Crew Hub — Crafted together, frame by frame."
    width={1584}
    height={672}
    loading="eager"
    fetchPriority="high"
    decoding="async"
   />
   <span className="reference-hero-star" aria-hidden="true">✦</span>
   <span className="reference-hero-flare" aria-hidden="true">✧</span>
  </header>
  <section className="reference-grid" aria-label="Studio sections">
   {destinations.map((item,i)=><Link className="reference-frame reference-card" href={item.href} key={item.href}>
    <span className="reference-icon" aria-hidden="true"><img src={'/icon-'+item.icon+'.png'} alt="" width={130} height={130}/></span>
    <span className="reference-copy">{i===4&&<span className="reference-crown" aria-hidden="true">♛</span>}<strong>{item.label}</strong><small>{item.desc}</small></span>
    {i!==4&&<span className="reference-index" aria-hidden="true">{String(i+1).padStart(2,'0')}</span>}
    <span className="reference-arrow" aria-hidden="true">↗︎</span>
   </Link>)}
  </section>
  <Ribbons/>
  <section className="reference-bts-section" aria-label="Behind the Scenes">
   <Link
    href="/gallery"
    className="reference-frame reference-bts-card"
    aria-label="Behind the Scenes — Plateau Crew Hub"
   >
    <span className="reference-bts-scene" aria-hidden="true">
     <img
      className="reference-bts-art"
      src="/behind-the-scenes-hero.avif"
      alt=""
      width={800}
      height={339}
      decoding="async"
      loading="lazy"
     />
    </span>
    <span className="reference-bts-orbit-star" aria-hidden="true">✦</span>
    <span className="reference-bts-shimmer-badge" aria-hidden="true">✧</span>
    <span className="reference-bts-sweep" />
    <span className="reference-bts-glints" />
    <span className="reference-bts-flare" aria-hidden="true">✧</span>
   </Link>
  </section>
  <ScreenplaySection/>
 </main>;
}
