import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import stork from '../../assets/brand/yourkly-stork.png'
import wordmark from '../../assets/brand/yourkly-wordmark.png'
import { WALKTHROUGH, FEATURES, EXAMPLE_STORIES, ENTRY_OPTIONS } from './content'
import './landing.css'

const icons = {
  arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
  chevron: <path d="m6 9 6 6 6-6" />,
  file: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h6" /></>,
  history: <><path d="M3 12a9 9 0 1 0 2.7-6.4L3 8m0-5v5h5" /><path d="M12 7v5l3 2" /></>,
  handoff: <path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4" />,
}
function Icon({ name, size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>
}
function Brand() {
  return <span className="ykl-brand" aria-hidden="true"><img src={stork} alt="" width="32" height="28" /><img src={wordmark} alt="" width="98" height="33" /></span>
}
const navData = [
  { label: 'Product', links: [['#yk-workspace', 'Tour the workspace'], ['#yk-features', 'What you can do'], ['#yk-start', 'Ways to start']] },
  { label: 'Resources', links: [['#yk-examples', 'Example workflows'], ['/help', 'Getting started'], ['/help/glossary', 'GitHub in plain language']] },
]
function SiteLink({ to, children, ...props }) {
  return to.startsWith('/') ? <Link to={to} {...props}>{children}</Link> : <a href={to} {...props}>{children}</a>
}
function Navigation({ signIn, signingIn, missingConfig, openGuide }) {
  const header = useRef(null)
  function closeMenus() { header.current?.querySelectorAll('details[open]').forEach(menu => { menu.open = false }) }
  useEffect(() => {
    function closeOutside(event) { if (header.current && !header.current.contains(event.target)) closeMenus() }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])
  function escapeMenu(event) {
    if (event.key !== 'Escape') return
    const menu = event.target.closest('details[open]')
    if (menu) { menu.open = false; menu.querySelector('summary')?.focus(); event.preventDefault() }
  }
  return <header className="ykl-nav" ref={header}>
    <a href="/" className="ykl-logo-link" aria-label="Yourkly home"><Brand /></a>
    <nav className="ykl-desktop-nav" aria-label="Main navigation" onKeyDown={escapeMenu}>
      {navData.map(group => <details key={group.label} onToggle={event => {
        if (event.currentTarget.open) for (const menu of header.current.querySelectorAll('.ykl-desktop-nav details[open]')) if (menu !== event.currentTarget) menu.open = false
      }}>
        <summary>{group.label}<Icon name="chevron" size={14} /></summary>
        <div className="ykl-dropdown">{group.links.map(([to, label]) => <SiteLink key={to} to={to} onClick={closeMenus}>{label}</SiteLink>)}</div>
      </details>)}
    </nav>
    <div className="ykl-nav-actions">
      {!missingConfig && <button type="button" className="ykl-text-button" onClick={signIn} disabled={signingIn}>{signingIn ? 'Connecting…' : 'Sign in'}</button>}
      <button className="ykl-button ykl-small ykl-outline" type="button" onClick={openGuide}>Get started</button>
    </div>
    <details className="ykl-mobile-nav" onKeyDown={escapeMenu}>
      <summary>Menu<Icon name="chevron" size={14} /></summary>
      <nav className="ykl-dropdown" aria-label="Mobile navigation">
        {navData.flatMap(group => group.links).map(([to, label]) => <SiteLink key={to} to={to} onClick={closeMenus}>{label}</SiteLink>)}
        {!missingConfig && <button type="button" onClick={() => { closeMenus(); signIn() }} disabled={signingIn}>Sign in</button>}
      </nav>
    </details>
  </header>
}
function WorkspaceSwitch({ selected, select, compact = false }) {
  const buttons = useRef([])
  function moveFocus(event, index) {
    let next
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % WALKTHROUGH.length
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index + WALKTHROUGH.length - 1) % WALKTHROUGH.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = WALKTHROUGH.length - 1
    if (next !== undefined) { event.preventDefault(); select(next); buttons.current[next]?.focus() }
  }
  return <div className={compact ? 'ykl-switch ykl-switch-compact' : 'ykl-switch'} role="group" aria-label={compact ? 'Sample project sections' : 'Explore the workspace'}>
    {WALKTHROUGH.map((view, index) => <button key={view.id} ref={button => { buttons.current[index] = button }} type="button" aria-pressed={selected === index} onClick={() => select(index)} onKeyDown={event => moveFocus(event, index)}>{view.label}</button>)}
  </div>
}
function Workspace({ selected, select, headingRef }) {
  const view = WALKTHROUGH[selected]
  return <section id="yk-workspace" className="ykl-tour ykl-wrap" aria-label="Interactive sample Yourkly workspace">
    <div className="ykl-window">
      <div className="ykl-window-head"><span className="ykl-dots" aria-hidden="true"><i /><i /><i /></span><strong>Neighborhood swap</strong><span className="ykl-sample">Sample project</span></div>
      <div className="ykl-window-body">
        <div className="ykl-window-sidebar"><p>Project workspace</p><WorkspaceSwitch selected={selected} select={select} compact /></div>
        <div className="ykl-window-contents" aria-live="polite"><div className="ykl-panel-change" key={view.id}>
          <h2 ref={headingRef} tabIndex="-1">{view.title}</h2><p>{view.description}</p>
          <ul>{view.rows.map(([title, detail]) => <li key={title}><span className="ykl-timeline-dot" aria-hidden="true" /><div><strong>{title}</strong><span>{detail}</span></div></li>)}</ul>
        </div></div>
      </div>
    </div>
    <WorkspaceSwitch selected={selected} select={select} />
  </section>
}
function ProductFacts() {
  const [paused, setPaused] = useState(false)
  const facts = [[String(ENTRY_OPTIONS.length), 'ways to start'], [String(WALKTHROUGH.length), 'workspace views to explore'], ['No move', 'when you connect GitHub'], ['No Git', 'experience needed to start']]
  function factList(duplicate) { return <ul aria-hidden={duplicate ? true : undefined}>{facts.map(([value, label]) => <li key={label}><strong>{value}</strong><span>{label}</span></li>)}</ul> }
  return <section className="ykl-facts" aria-label="Yourkly product facts">
    <div className="ykl-fact-viewport"><div className={'ykl-fact-track' + (paused ? ' is-paused' : '')}>{factList(false)}{factList(true)}</div></div>
    <button type="button" className="ykl-text-button ykl-fact-pause" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? 'Play' : 'Pause'}</button>
  </section>
}
function FeatureCards({ jumpTo }) {
  const [expanded, setExpanded] = useState(0)
  return <section className="ykl-wrap ykl-section" id="yk-features" data-reveal aria-labelledby="yk-features-title">
    <p className="ykl-kicker">The workspace</p><h2 id="yk-features-title">Less jargon. More working on it.</h2>
    <div className="ykl-feature-grid">{FEATURES.map((feature, index) => <div key={feature.name} className={'ykl-feature' + (index === expanded ? ' is-current' : '')}>
      <button type="button" aria-expanded={index === expanded} aria-controls={'yk-feature-' + index} onClick={() => setExpanded(index === expanded ? null : index)}>
        <span className="ykl-feature-icon"><Icon name={feature.icon} size={23} /></span><strong>{feature.name}</strong><span>{feature.text}</span><Icon name="chevron" size={16} />
      </button>
      <div className="ykl-feature-detail" id={'yk-feature-' + index} hidden={index !== expanded}><p>{feature.detail}</p><button type="button" className="ykl-inline" onClick={() => jumpTo(feature.example)}>See it in the walkthrough <Icon name="arrow" size={15} /></button></div>
    </div>)}</div>
  </section>
}
function Examples() {
  const [index, setIndex] = useState(0)
  const story = EXAMPLE_STORIES[index]
  function next(delta) { setIndex(current => (current + delta + EXAMPLE_STORIES.length) % EXAMPLE_STORIES.length) }
  return <section id="yk-examples" className="ykl-wrap ykl-section ykl-stories" data-reveal aria-roledescription="carousel" aria-labelledby="yk-story-title">
    <div><p className="ykl-kicker">Example workflows</p><h2 id="yk-story-title">What that looks like in practice.</h2></div>
    <div className="ykl-story-card" aria-live="polite"><div className="ykl-panel-change" key={index}><p className="ykl-kicker">{story.label}</p><h3>{story.title}</h3><p>{story.text}</p></div></div>
    <div className="ykl-story-controls" role="group" aria-label="Carousel controls"><button className="ykl-button ykl-outline is-prev" type="button" onClick={() => next(-1)} aria-label="Previous example"><Icon name="arrow" /></button><span aria-live="polite">{index + 1} / {EXAMPLE_STORIES.length}</span><button className="ykl-button ykl-outline" type="button" onClick={() => next(1)} aria-label="Next example"><Icon name="arrow" /></button></div>
  </section>
}
function Footer() {
  return <footer className="ykl-footer"><div className="ykl-wrap ykl-footer-grid">
    <div><a href="/" aria-label="Yourkly home"><Brand /></a><p>Your work, delivered in plain language.</p></div>
    {navData.map(group => <nav key={group.label} aria-label={group.label + ' footer'}><h2>{group.label}</h2>{group.links.map(([to, label]) => <SiteLink key={to} to={to}>{label}</SiteLink>)}</nav>)}
    <nav aria-label="Support footer"><h2>Support</h2><Link to="/help/contact">Contact and feedback</Link><Link to="/help/troubleshooting">Troubleshooting</Link><a href="https://github.com/Naylahknee/yourkly/issues/new" target="_blank" rel="noopener noreferrer">Report an issue ↗</a></nav>
  </div><div className="ykl-wrap ykl-footer-bottom">© 2026 Yourkly</div></footer>
}
export default function LandingExperience({ startProject, openGuide, signIn, signingIn, missingConfig, savedProjectCount, alerts }) {
  const [selected, select] = useState(0)
  const root = useRef(null)
  const heading = useRef(null)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
      if (isIntersecting) { target.classList.add('ykl-revealed'); observer.unobserve(target) }
    }), { threshold: 0.14 })
    root.current?.querySelectorAll('[data-reveal]').forEach(section => observer.observe(section))
    return () => observer.disconnect()
  }, [])
  function jumpTo(index) {
    select(index)
    window.requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); root.current?.querySelector('#yk-workspace')?.scrollIntoView({ block: 'start' }) })
  }
  const startLabel = savedProjectCount ? 'Continue with Yourkly' : 'Start a project'
  return <div className="ykl" ref={root}>
    <a className="ykl-skip" href="#yk-main">Skip to content</a>
    <Navigation signIn={signIn} signingIn={signingIn} missingConfig={missingConfig} openGuide={openGuide} />
    <main id="yk-main">
      <section className="ykl-hero" aria-labelledby="yk-hero-title"><div className="ykl-pixel-field" aria-hidden="true" /><div className="ykl-intro">
        <h1 id="yk-hero-title">Your work, delivered<br className="ykl-break" /> in plain language.</h1>
        <p>See where you left off, understand what changed, and keep building.</p>
        <div className="ykl-actions"><button type="button" className="ykl-button ykl-primary" onClick={startProject}>{startLabel}<Icon name="arrow" size={16} /></button><a href="#yk-workspace" className="ykl-button ykl-outline">Explore the workspace</a></div>
        {savedProjectCount > 0 && <p className="ykl-note">You have {savedProjectCount} {savedProjectCount === 1 ? 'project' : 'projects'} saved on this device.</p>}
        {alerts}
        <div className="ykl-stork"><img src={stork} alt="" width="140" height="120" fetchPriority="high" /></div>
      </div></section>
      <Workspace selected={selected} select={select} headingRef={heading} />
      <ProductFacts /><FeatureCards jumpTo={jumpTo} /><Examples />
      <section className="ykl-wrap ykl-section ykl-convert" id="yk-start" data-reveal><div className="ykl-convert-inner">
        <p className="ykl-kicker">Your next project</p><h2>Bring the work. We’ll make it clear.</h2>
        <div className="ykl-entry-grid">{ENTRY_OPTIONS.map(option => <div key={option.name}><h3>{option.name}</h3><p>{option.text}</p></div>)}</div>
        <div className="ykl-actions"><button type="button" className="ykl-button ykl-primary" onClick={startProject}>{startLabel}<Icon name="arrow" size={16} /></button>{missingConfig ? <p className="ykl-note">GitHub sign-in isn’t enabled in this preview.</p> : <button type="button" className="ykl-button ykl-outline" onClick={signIn} disabled={signingIn}>{signingIn ? 'Connecting…' : 'Connect GitHub'}</button>}</div>
      </div></section>
    </main><Footer />
  </div>
}
