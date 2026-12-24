// Slim founders strip at the top of the footer.
const X=<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M17.700 3h3.200l-7 8 8.200 10.900h-6.400l-5-6.600-5.800 6.600H1.700l7.500-8.600L1.300 3h6.600l4.500 6zm-1.100 17h1.800L6.900 4.800H5z"/></svg>;
const IN=<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M2.500 8.500h4.200V21H2.500zM4.600 2.500a2.400 2.400 0 1 1 0 4.800 2.400 2.400 0 0 1 0-4.800zM9.300 8.500h4v1.750h.06c.56-1 1.930-2.080 3.970-2.080 4.240 0 5.020 2.640 5.020 6.070V21h-4.180v-5.990c0-1.430-.03-3.270-2.080-3.270-2.080 0-2.400 1.560-2.400 3.160V21H9.300z"/></svg>;

const Person=({name,role,href,on,icon,side})=><a className={"fb-person fb-"+side} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${name}, ${role.toLowerCase()} of AlphaHedgeQuant, on ${on}`}>
 <span className="fb-mono" aria-hidden="true">{name[0]}</span>
 <span className="fb-text"><b>{name}</b><small>{role}<i>{icon}</i></small></span>
</a>;

export default function FoundersBanner(){
 return <section className="fb" aria-label="Founders">
  <Person side="left" name="Shreyash" role="Founder" href="https://x.com/Shreyy214" on="X" icon={X}/>
  <span className="fb-join" aria-hidden="true"/>
  <Person side="right" name="Vraj" role="Co-founder" href="https://www.linkedin.com/in/vraj-gujrathi/" on="LinkedIn" icon={IN}/>
 </section>;
}
