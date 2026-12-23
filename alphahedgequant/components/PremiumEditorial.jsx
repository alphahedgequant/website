"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import HomeShowcase from "./HomeShowcase";
import QuantField from "./QuantField";
import HomeGlobal,{IndexTape} from "./HomeGlobal";
import HomeNew from "./HomeNew";
import RouteMotif from "./RouteMotif";

const principles=[
 ["Clarity is a form of respect.","Financial tools should reveal where information comes from, how calculations work, and what they cannot explain. Understanding should not be reserved for insiders."],
 ["Uncertainty deserves honesty.","We distinguish observation from inference, hypothetical results from market data, and education from personal financial advice. Confidence should follow evidence."],
 ["People before spectacle.","We would rather make an explanation useful than a claim impressive. Thoughtful design should make difficult things easier to understand—not harder to question."],
 ["Time is our measure.","We aspire to improve through testing, feedback, corrections, and maintenance. A reputation is not made in a launch. It accumulates through repeated behavior."]
];
export default function PremiumEditorial({about=false,regions=[],tracked=0,countries=0}){
 const [theme,setTheme]=useState("dark");
 useEffect(()=>{try{setTheme(localStorage.getItem("ahq-theme")==="light"?"light":"dark")}catch{}},[]);
 useEffect(()=>{const root=document.documentElement;const check=()=>setTheme(root.dataset.theme==="light"?"light":"dark");const mo=new MutationObserver(check);mo.observe(root,{attributes:true,attributeFilter:["data-theme"]});return()=>mo.disconnect()},[]);
 useEffect(()=>{const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add("on");io.unobserve(e.target)}}),{threshold:.09});document.querySelectorAll(".premium-page .pr-reveal").forEach(n=>io.observe(n));return()=>io.disconnect()},[about]);
 const switchTheme=(t)=>{setTheme(t);document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;try{localStorage.setItem("ahq-theme",t)}catch{}};
 return <div className="premium-page" data-view={about?"about":"home"}>
 <div className="premium-progress" aria-hidden="true"/>
 <div className="premium-appearance" aria-label="Appearance"><span>APPEARANCE</span><button type="button" aria-label="Dark theme" aria-pressed={theme==="dark"} onClick={()=>switchTheme("dark")}>☾</button><button type="button" aria-label="Light theme" aria-pressed={theme==="light"} onClick={()=>switchTheme("light")}>☼</button></div>
 {about?<>
 <section className="pr-about-hero"><RouteMotif kind="rings" className="pr-hero-surface pr-about-motif"/><div className="pr-wrap"><p className="pr-kicker pr-reveal">ABOUT ALPHAHEDGEQUANT / A LONG VIEW</p><h1 className="pr-display pr-about-title pr-reveal">We're here<br/>for the <em>long term.</em></h1><p className="pr-lead pr-reveal">Not because we can predict what comes next. Because we believe the way people understand markets deserves to keep getting better.</p><div className="pr-actions pr-reveal"><a href="#principles" className="pr-btn pr-btn-primary">Read our principles ↓</a><Link href="/" className="pr-btn pr-btn-outline">Explore the experience ↗</Link></div></div><div className="pr-ghost-alpha" aria-hidden="true">α</div></section>
 <section className="pr-light-strip pr-letter"><div className="pr-wrap"><p className="pr-kicker pr-reveal">A LETTER FROM THE BEGINNING</p><h2 className="pr-display pr-reveal">Trust isn't claimed.<br/><span>It's earned, slowly.</span></h2><div className="pr-letter-text pr-reveal"><p>The financial world is full of urgent voices. It rewards speed, confidence, and certainty—even when certainty is impossible.</p><p>We believe there is another way to build. One that respects curiosity. One that explains the inputs behind the answers. One that acknowledges what a model cannot know.</p><p>AlphaHedgeQuant exists to make market research, options analytics, and quantitative learning more accessible to people willing to ask better questions.</p><p>We do not expect trust on arrival. We intend to earn it through the ordinary work of being accurate when we can, transparent when we cannot, and accountable when we fall short.</p><p>Our horizon isn't the next announcement. It's the years of learning, criticism, and improvement that make something useful worth keeping.</p></div></div></section>
 <section className="pr-section pr-darksection" id="principles"><div className="pr-wrap"><p className="pr-kicker pr-reveal">OUR PRINCIPLES / IN PRACTICE</p><h2 className="pr-display pr-reveal">A standard we<br/><em>hold ourselves to.</em></h2><div className="pr-principles">{principles.map(([title,copy],i)=><div className="pr-principle pr-reveal" key={title}><b>0{i+1}</b><h3>{title}</h3><p>{copy}</p></div>)}</div></div></section>
 <section className="pr-section pr-trust"><div className="pr-wrap"><p className="pr-kicker pr-reveal">TRUST, WITHOUT THEATRE</p><h2 className="pr-display pr-reveal">What you should<br/><em>expect from us.</em></h2><div className="pr-trustgrid">{[["DATA","Visible provenance.","We aim to identify sources and distinguish live, delayed, illustrative, and unavailable data whenever that difference matters."],["RESEARCH","Explainable methods.","Models should come with assumptions, limitations, and accessible explanations—not unexplained scores presented as truth."],["SECURITY","Careful stewardship.","We take responsible handling of information seriously. We will not imply security audits, certifications, or protections that we cannot verify."],["ACCOUNTABILITY","Room to be corrected.","We want the product to improve through challenge. We will not confuse marketing confidence with institutional trust."]].map(([a,b,c],i)=><article className="pr-trustcard pr-reveal" key={a}><span>0{i+1} / {a}</span><h3>{b}</h3><p>{c}</p></article>)}</div></div></section>
 <section className="pr-finale pr-wrap"><p className="pr-kicker pr-reveal">A LONG-TERM COMMITMENT</p><h2 className="pr-display pr-reveal">Some things<br/>are worth <em>building slowly.</em></h2><p className="pr-reveal">We are still at the beginning. Our ambition is simple to say and difficult to sustain: to build a place where the quality of research, the clarity of a tool, and the honesty of its limitations matter more than the volume of its claims.</p><Link href="/" className="pr-btn pr-btn-primary pr-reveal">Return to the experience ↗</Link></section>
 </>:<>
 <QuantField/>
 <section className="pr-home-hero"><div className="pr-wrap pr-hero-grid"><div className="pr-hero-copy"><h1 className="pr-display pr-hero-title pr-reveal">Decoding market<br/>inefficiencies<br/>by quantifying<br/><em>opportunities.</em></h1><p className="pr-lead pr-reveal">Markets move in numbers. Understanding moves in layers. Explore the evidence, the uncertainty, and the questions behind every decision.</p><div className="pr-actions pr-reveal"><Link href="/markets" className="pr-btn pr-btn-primary">Explore global markets</Link><Link href="/options" className="pr-btn pr-btn-outline">Open the options desk</Link></div></div><figure className="qf-stage qf-hero" data-qf="surface"><figcaption><span className="qf-eq"><i>C</i> = <i>S</i> N(<i>d</i><sub>1</sub>) − <i>K</i> e<sup>−<i>rT</i></sup> N(<i>d</i><sub>2</sub>)</span><small>Black–Scholes and the volatility smile it cannot explain. Illustrative.</small></figcaption></figure></div></section>
 <IndexTape regions={regions}/>
 <HomeGlobal regions={regions}/>
 <HomeNew tracked={tracked} countries={countries}/>
 <HomeShowcase markets={countries+2} tracked={tracked}/>
 <section className="pr-light-strip"><div className="pr-wrap"><p className="pr-kicker pr-reveal">A DIFFERENT STANDARD</p><h2 className="pr-statement pr-reveal">An opinion is easy.<br/><span>Understanding takes work.</span><br/>We choose the work.</h2></div></section>
 <section className="pr-section pr-darksection" aria-labelledby="ahq-ipo-intelligence">
  <div className="pr-wrap qf-split"><div>
    <p className="pr-kicker pr-reveal">INDIAN IPO INTELLIGENCE / MARKET RESEARCH</p>
    <h2 id="ahq-ipo-intelligence" className="pr-display pr-reveal">From an IPO's opening<br/>to its <em>market debut.</em></h2>
    <p className="pr-lead pr-reveal">AlphaHedgeQuant IPO Intelligence follows Indian NSE and BSE initial public offerings with public information on opening and closing dates, issue price bands, lot sizes, subscription data and actual listing performance, plus two figures of our own: a demand score and the AHQ Expected Premium. Both are estimates, not promises. Where a third-party grey market figure appears, remember that GMP is unofficial and not exchange-verified.</p>
    <div className="pr-actions pr-reveal"><Link href="/ipo" className="pr-btn pr-btn-primary">Explore IPO Intelligence ↗</Link></div></div>
    <figure className="qf-stage" data-qf="bell"><figcaption><span className="qf-eq"><i>f</i>(<b>x</b>) ∝ exp(−½ <b>x</b><sup>⊤</sup>Σ<sup>−1</sup><b>x</b>)</span><small>Two related outcomes, one probability surface</small></figcaption></figure>
  </div>
 </section>
 <section className="pr-section pr-darksection" aria-labelledby="ahq-public-research">
   <div className="pr-wrap qf-split qf-flip"><div>
     <p className="pr-kicker pr-reveal">OPEN RESEARCH LIBRARY / RESEARCH NOTES</p>
     <h2 id="ahq-public-research" className="pr-display pr-reveal">The mathematics.<br/><em>Not just the headlines.</em></h2>
     <p className="pr-lead pr-reveal">Explore AlphaHedgeQuant's library of Indian IPO and quantitative finance guides. Work through GMP versus listing gains, IPO allotment, book building, prospectus valuation, option Greeks, implied volatility, gamma exposure, cointegration, backtesting biases and risk-based position sizing. Each article includes worked examples, methodological limitations and research references.</p>
     <div className="pr-actions pr-reveal"><Link href="/library" className="pr-btn pr-btn-primary">Explore the research library ↗</Link></div></div>
     <figure className="qf-stage" data-qf="lorenz"><figcaption><span className="qf-eq"><i>ẋ</i> = <i>σ</i>(<i>y</i> − <i>x</i>)</span><small>The Lorenz system: exact rules, and still no long-range forecast</small></figcaption></figure>
   </div>
 </section>
 <section className="pr-section pr-darksection" aria-labelledby="ahq-research-previews"><div className="pr-wrap">
   <p className="pr-kicker pr-reveal">RESEARCH PAPERS / QUANT MODELS / MACRO OUTLOOK</p>
   <h2 className="pr-display pr-reveal" id="ahq-research-previews">An open introduction.<br/><em>A deeper reading.</em></h2>
   <p className="pr-lead pr-reveal">Explore our academic research catalogue, mathematical finance model library and India/global macro outlooks. Begin with the research questions, assumptions and core concepts, then follow the methodology into the dedicated collections.</p>
   <div className="pr-actions pr-reveal">
      <Link href="/library/series/research-papers" className="pr-btn pr-btn-outline">Research Papers ↗</Link>
      <Link href="/library/series/quant-models" className="pr-btn pr-btn-outline">Quant Models ↗</Link>
      <Link href="/library/series/macro-outlook" className="pr-btn pr-btn-primary">Macro Outlook ↗</Link>
   </div>
 </div></section>
 <section className="pr-section pr-trust"><div className="pr-wrap"><p className="pr-kicker pr-reveal">WHAT TRUST LOOKS LIKE TO US</p><h2 className="pr-display pr-reveal">Not a promise<br/>to be perfect.<br/><em>A commitment to be clear.</em></h2><div className="pr-credgrid">{[["I / TRANSPARENCY","Show the source.","When data is absent, say so. When a number is estimated, label it. Never ask people to confuse a model with reality."],["II / HUMILITY","Respect uncertainty.","Good research makes space for doubt. An error corrected is better than a certainty performed."],["III / TIME","Build for return visits.","Earn confidence through consistent work, maintenance, documentation, and a product that gets clearer with use."]].map(([a,b,c])=><article className="pr-credcard pr-reveal" key={a}><small>{a}</small><h3>{b}</h3><p>{c}</p></article>)}</div></div></section>
 <section className="pr-finale pr-wrap"><figure className="qf-stage qf-alpha" data-qf="alpha"><figcaption><span className="qf-eq"><i>r</i> = <i>α</i> + <i>β r</i><sub>m</sub> + <i>ε</i></span><small>What is left once the market is explained</small></figcaption></figure><h2 className="pr-display pr-reveal">See deeper.<br/><em>Think longer.</em></h2><p className="pr-reveal">Explore a platform committed to making complex financial ideas understandable without pretending markets are simple.</p><Link className="pr-btn pr-btn-primary pr-reveal" href="/about">Understand why we build ↗</Link></section>
 </>}
 </div>
}
