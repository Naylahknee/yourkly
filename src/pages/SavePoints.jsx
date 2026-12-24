/**
 * SavePoints.jsx — /p/:repo/points (max-width 800px)
 *
 * Go back to an earlier version (HANDOFF §7.13).
 *
 * Restores supported text files changed in the selected Save Point. It does
 * not reset the entire project tree. Existing history and local drafts stay.
 */

import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { getSavePointCount, getCommits, getCommitDetails, getFileAtCommit, getFileContent, saveFile } from '../api/github'
import { recordSave } from '../utils/projectMemory'
import { timeAgo, formatCommitLabel } from '../utils/time'
import { splitCommitMessage, commitAuthor } from '../utils/commitText'
import { projectName } from '../utils/projectName'

export default function SavePoints({ auth }) {
  const { owner, repo } = useParams()
  const { token, user } = auth

  const [commits, setCommits]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)
  const [confirming, setConfirming] = useState(null)  // sha awaiting confirmation
  const [working, setWorking]   = useState(false)
  const [restored, setRestored] = useState(null)      // { title, files }
  const [total, setTotal]       = useState(null)      // null = couldn't count

  useEffect(() => {
    if (!token || !owner) return
    getCommits(token, owner, repo, 30)
      .then(setCommits)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [token, owner, repo])

  // Only for the version numbers. Failing to count costs a "v18", not the page.
  useEffect(() => {
    if (!token || !owner) return
    let cancelled = false
    getSavePointCount(token, owner, repo).then(n => { if (!cancelled) setTotal(n) })
    return () => { cancelled = true }
  }, [token, owner, repo])

  async function restore(commit) {
    setWorking(true)
    setError(null)
    setRestored(null)
    const title = formatCommitLabel((commit.commit?.message || '').split('\n')[0])
    const completed = []
    try {
      const details = await getCommitDetails(token, owner, repo, commit.sha)
      if (!details) throw new Error('Could not read that Save Point. No files were changed.')
      // The text editor must not decode and rewrite images or other binaries.
      const files = (details.files || []).filter(f => f.status !== 'removed' && /\.(txt|md|markdown|mdx|text|rst)$/i.test(f.filename))
      if (files.length === 0) throw new Error('That Save Point has no supported text files to restore.')

      const message = `Went back to "${title}"`
      let lastSha = null
      // Read everything before the first write, so a read failure cannot leave
      // a partly restored set. Each write still checks the current blob SHA.
      const prepared = await Promise.all(files.map(async file => {
        const old = await getFileAtCommit(token, owner, repo, file.filename, commit.sha)
        if (typeof old !== 'string') throw new Error('Could not read the earlier text. No files were changed.')
        const now = await getFileContent(token, owner, repo, file.filename).catch(error => {
          if (error.status === 404) return null
          throw error
        })
        return { path: file.filename, content: old, sha: now?.sha }
      }))
      for (const file of prepared) {
        const result = await saveFile(
          token, owner, repo, file.path, file.content, file.sha, message
        )
        lastSha = result.commit?.sha || lastSha
        completed.push(file.path)
      }
      recordSave(owner, repo, message, lastSha)
      setRestored({ title, files: files.map(f => f.filename) })
      setConfirming(null)
      const fresh = await getCommits(token, owner, repo, 30).catch(() => commits)
      setCommits(fresh)
    } catch (e) {
      setError(completed.length
        ? `Restored ${completed.join(', ')} before the next file failed. Earlier versions remain in history. ${e.message || 'Try again.'}`
        : e.message || 'Could not put those files back.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="screen-padded points-screen">
      <Link to={`/p/${owner}/${repo}`} className="back-link">← {projectName(repo)}</Link>
      <h1 className="points-title">Restore earlier text files</h1>
      <p className="points-intro">
        Restore the text files changed in a Save Point. Images, other file types and files
        removed in that Save Point are left alone. This does not reset the whole project.
        Each restored file gets a new Save Point, and earlier versions stay in history.
      </p>

      {restored && (
        <div className="points-restored">
          <span className="points-restored-tick" aria-hidden="true">✓</span>
          <div>
            <div>
              Restored {restored.files.join(', ')} from "{restored.title}". The restored text is saved
              in your history. Other files and local drafts were left alone.
            </div>
            <Link to={`/p/${owner}/${repo}/files`} className="text-link">Open the file</Link>
          </div>
        </div>
      )}

      {loading && <p className="state-loading">Getting your Save Points from GitHub…</p>}
      {error && <p className="error-box">{error}</p>}
      {!loading && !error && commits.length === 0 && (
        <p className="changed-empty">No Save Points yet, so there's nothing to go back to.</p>
      )}

      <div className="points-list">
        {commits.map((c, i) => {
          const { title } = splitCommitMessage(c.commit?.message)
          const who = commitAuthor(c, user?.login)
          const when = c.commit?.author?.date
          // Page one, newest first, so the top row is the latest Save Point.
          const version = total ? total - i : null
          return (
            <div key={c.sha} className="points-row">
              <div>
                <div className="points-row-title">{title}</div>
                <div className="points-row-meta">
                  {who} · {when ? timeAgo(when) : 'date unknown'}
                  {version > 0 ? <> · v{version}</> : null}
                </div>
              </div>
              {confirming === c.sha ? (
                <div className="points-confirm">
                  <span className="points-confirm-text">Restore the text files changed in this Save Point?</span>
                  <button className="pl-btn-primary points-action" disabled={working} onClick={() => restore(c)}>
                    {working ? 'Putting them back…' : 'Yes, go back to this'}
                  </button>
                  <button className="pl-btn points-action" disabled={working} onClick={() => setConfirming(null)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button className="pl-btn points-action" onClick={() => setConfirming(c.sha)}>
                  Go back to this version
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
