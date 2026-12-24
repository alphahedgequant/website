// Founders banner at the top of the footer. Two price paths (Brownian bridges, decorative) start at each name and meet at α.
const X=<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M17.700 3h3.200l-7 8 8.200 10.900h-6.400l-5-6.600-5.800 6.600H1.700l7.500-8.600L1.300 3h6.600l4.500 6zm-1.100 17h1.800L6.900 4.800H5z"/></svg>;
const IN=<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M2.500 8.500h4.200V21H2.500zM4.600 2.500a2.400 2.400 0 1 1 0 4.800 2.400 2.400 0 0 1 0-4.800zM9.300 8.500h4v1.750h.06c.56-1 1.930-2.080 3.970-2.080 4.240 0 5.020 2.640 5.020 6.070V21h-4.180v-5.990c0-1.430-.03-3.270-2.080-3.270-2.080 0-2.400 1.560-2.400 3.160V21H9.300z"/></svg>;
const PATHS=["M0 150.0L9 138.6L17 138.0L26 134.2L34 129.0L43 133.3L51 131.7L60 127.9L69 137.5L77 132.3L86 122.0L94 111.1L103 105.6L111 107.9L120 111.4L129 116.7L137 126.7L146 135.9L154 138.2L163 145.0L171 147.4L180 142.0L189 145.6L197 144.2L206 141.1L214 152.5L223 155.8L231 151.0L240 148.8L249 162.4L257 159.1L266 162.3L274 164.7L283 166.3L291 168.5L300 163.7L309 159.0L317 156.2L326 152.2L334 155.8L343 164.3L351 156.8L360 158.7L369 150.6L377 144.4L386 141.1L394 140.2L403 135.6L411 116.7L420 124.2L429 120.7L437 114.9L446 117.7L454 112.1L463 101.0L471 102.5L480 103.6L489 96.5L497 100.3L506 101.1L514 92.0L523 101.8L531 101.9L540 92.8L549 94.1L557 93.2L566 98.0L574 87.4L583 92.6L591 97.1L600 100.0","M1200 50.0L1191 54.5L1183 63.7L1174 69.0L1166 70.4L1157 65.4L1149 73.2L1140 80.2L1131 82.7L1123 84.2L1114 89.5L1106 73.4L1097 76.0L1089 60.0L1080 62.1L1071 69.6L1063 82.6L1054 80.0L1046 83.3L1037 83.4L1029 69.2L1020 74.5L1011 74.9L1003 75.8L994 70.1L986 70.3L977 71.3L969 80.2L960 82.6L951 106.1L943 103.9L934 102.6L926 102.8L917 97.9L909 108.4L900 113.1L891 105.2L883 106.4L874 114.4L866 105.5L857 107.0L849 105.9L840 121.8L831 125.0L823 122.8L814 119.5L806 132.5L797 129.9L789 145.4L780 135.6L771 134.8L763 133.7L754 129.5L746 128.6L737 133.6L729 129.7L720 120.7L711 130.1L703 140.2L694 136.2L686 138.6L677 122.2L669 129.5L660 121.2L651 118.0L643 132.7L634 124.9L626 125.5L617 118.9L609 107.2L600 100.0"];

const Person=({name,role,href,label,icon,side})=><div className={"fb-person fb-"+side}>
 <p className="fb-role">{role}</p>
 <p className="fb-name">{name}</p>
 <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${name}, AlphaHedgeQuant ${role.toLowerCase()}, on ${label==="LinkedIn"?label:"X"}`}>{icon}{label}</a>
</div>;

export default function FoundersBanner(){
 return <section className="fb" aria-label="The people behind AlphaHedgeQuant">
  <svg className="fb-paths" viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden="true">
   {PATHS.map((d,i)=><g key={i}><path d={d} className="fb-line"/><path d={d} pathLength="100" className="fb-pulse"/></g>)}
  </svg>
  <div className="fb-row">
   <Person side="left" name="Shreyash" role="Founder" href="https://x.com/Shreyy214" label="@Shreyy214" icon={X}/>
   <div className="fb-alpha" aria-hidden="true"><i/><span>α</span></div>
   <Person side="right" name="Vraj" role="Co-founder" href="https://www.linkedin.com/in/vraj-gujrathi/" label="LinkedIn" icon={IN}/>
  </div>
 </section>;
}
