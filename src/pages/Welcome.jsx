/**
 * Signed-out landing and project entry. The December 19 landing design is
 * isolated from the existing application. Secure OAuth and native routes stay
 * here, including failures and the session-ended recovery message.
 */

import { useState } from 'react'
import LandingExperience from '../components/landing/LandingExperience'
import BrandWordmark from '../components/BrandWordmark'
import { useNavigate } from 'react-router-dom'
import { nativeProjects } from '../utils/nativeProjectStore'

export default function Welcome() {
  const navigate = useNavigate()
  const clientId = import.meta.env.VITE_GITHUB_CLIENT_ID
  const missingConfig = !clientId

  const [signingIn, setSigningIn] = useState(false)
  const [startFailed, setStartFailed] = useState(false)
  const [onboarding, setOnboarding] = useState(null)

  function rememberStart(source) {
    try { localStorage.setItem('yourkly_onboarding_source', source) } catch { /* continue without persistence */ }
  }

  function chooseStart(source) {
    rememberStart(source)
    if (source === 'github') startSignIn()
    else if (source === 'yourkly') {
      try { localStorage.setItem('yourkly_mode', 'native') } catch { /* continue without persistence */ }
      navigate('/native/projects')
    }
    else setOnboarding('github')
  }

  async function startSignIn() {
    if (missingConfig || signingIn) return
    setSigningIn(true)
    setStartFailed(false)
    try {
      const response = await fetch('/api/oauth/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      const data = await response.json()
      if (!response.ok || !data.authorizeUrl) throw new Error('could_not_start')
      window.location.assign(data.authorizeUrl)
    } catch {
      setStartFailed(true)
      setSigningIn(false)
    }
  }

  // GitHub sends people back here with ?auth_error when sign-in doesn't finish.
  const params = new URLSearchParams(window.location.search)
  const authError = params.get('auth_error')
  const disconnectFailed = params.get('disconnect_failed') === '1'
  const sessionEnded = params.get('session_ended') === '1'

  // Native projects live in this browser's local storage. If the person has
  // been here before, say so on the landing page — otherwise the old projects
  // appearing after "Continue with Yourkly" feels like being logged into an
  // account nobody signed into.
  let savedProjectCount = 0
  try { savedProjectCount = nativeProjects().length } catch { /* storage may be blocked */ }

  const alerts = <>
    {authError === 'state_mismatch' ? <p role="alert" className="ykl-alert error-box">Yourkly couldn’t confirm sign-in started here, so it stopped. Nothing was lost. Try again.</p> : authError ? <p role="alert" className="ykl-alert error-box">Sign-in didn’t finish. Nothing was lost. Please try again.</p> : null}
    {startFailed && <p role="alert" className="ykl-alert error-box">Yourkly could not start the secure sign-in check. Please try again.</p>}
    {sessionEnded && <p role="alert" className="ykl-alert error-box">You were signed out to keep your projects safe. This happens after 2 hours without activity, or 8 hours in total. Anything you hadn't saved yet is still on this computer. Connect GitHub again to carry on.</p>}
    {disconnectFailed && <p role="alert" className="ykl-alert error-box">You’re signed out on this computer, but Yourkly couldn’t disconnect from GitHub. You can remove the connection in <a href="https://github.com/settings/applications" target="_blank" rel="noopener noreferrer">GitHub settings</a>.</p>}
    {missingConfig && <p role="status" className="ykl-alert error-box">GitHub sign-in is temporarily unavailable. You can still use projects saved on this device.</p>}
  </>

  if (onboarding === 'choose') {
    return (
      <div className="welcome-page onboarding-page mobile-flow mobile-flow--choose">
        <div className="onboarding-shell">
          <header className="landing-header"><BrandWordmark className="brand-wordmark--landing" /><button type="button" className="landing-signin" onClick={startSignIn} disabled={missingConfig || signingIn}>{signingIn ? 'Connecting…' : 'Sign in'}</button></header>
          {alerts}
          <button type="button" className="back-link onboarding-back" onClick={() => setOnboarding(null)}>← Back</button>
          <div className="onboarding-progress"><span>STEP 1 OF 3</span><i><b /></i></div>
          <h1>Where is your project<br />right now?</h1>
          <p className="onboarding-lead">Tell us where you're starting from. We'll guide you from here.</p>
          <div className="onboarding-options">
            <button onClick={() => chooseStart('yourkly')}><strong>I don't want to use GitHub</strong><small>Keep my projects in this browser on this device.</small><b>›</b></button>
            <button disabled={missingConfig || signingIn} onClick={() => chooseStart('github')}><strong>I already have a GitHub account</strong><small>Connect my existing account.</small><b>›</b></button>
            <button onClick={() => chooseStart('new')}><strong>I don't have a GitHub account yet</strong><small>I'm new and want to create a free account.</small><b>›</b></button>
            <button onClick={() => chooseStart('computer')}><strong>My project is on my computer</strong><small>We'll help you get it into GitHub.</small><b>›</b></button>
            <button onClick={() => chooseStart('builder')}><strong>It's on Lovable, Replit, Bolt, or Cursor</strong><small>We'll remember that and continue from there.</small><b>›</b></button>
            <button onClick={() => chooseStart('other')}><strong>It's somewhere else</strong><small>We'll help you connect the pieces.</small><b>›</b></button>
          </div>
        </div>
      </div>
    )
  }

  if (onboarding === 'github') {
    return (
      <div className="welcome-page onboarding-page mobile-flow mobile-flow--github">
        <div className="onboarding-shell">
          <header className="landing-header"><BrandWordmark className="brand-wordmark--landing" /><button type="button" className="landing-signin" onClick={startSignIn} disabled={missingConfig || signingIn}>{signingIn ? 'Connecting…' : 'Sign in'}</button></header>
          {alerts}
          <button type="button" className="back-link onboarding-back" onClick={() => setOnboarding('choose')}>← Back</button>
          <div className="onboarding-progress"><span>STEP 2 OF 3</span><i><b className="onboarding-progress--two" /></i></div>
          <h1>Create your free<br />GitHub account</h1>
          <p className="onboarding-lead">Yourkly uses GitHub to keep your project's files and history. GitHub is free and only takes a minute.</p>
          <ol className="onboarding-checklist">
            <li><b>1</b><span>Go to GitHub <small>(opens in a new tab)</small></span></li>
            <li><b>2</b><span>Create your free account</span></li>
            <li><b>3</b><span>Come back to Yourkly</span></li>
            <li><b>4</b><span>Connect your new account</span></li>
          </ol>
          <a className="landing-cta onboarding-github-cta" href="https://github.com/signup" target="_blank" rel="noopener noreferrer">Go to GitHub ↗</a>
          <button type="button" className="text-button" onClick={startSignIn} disabled={missingConfig || signingIn}>Already have a GitHub account? Connect instead</button>
          <div className="onboarding-return">We'll be here when you get back.</div>
        </div>
      </div>
    )
  }

  return <LandingExperience
    startProject={() => chooseStart('yourkly')}
    openGuide={() => setOnboarding('choose')}
    signIn={startSignIn}
    signingIn={signingIn}
    missingConfig={missingConfig}
    savedProjectCount={savedProjectCount}
    alerts={alerts}
  />
}
