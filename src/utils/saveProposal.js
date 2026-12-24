import { getRepoInfo, getCurrentHeadSha, createBranch, saveFile, createPullRequest, mergePullRequest } from '../api/github.js'
import { getDrafts, clearDraft } from './drafts.js'

// Keep the original blob identifiers for conflict detection. Preparing a
// proposal must never write to the default branch or discard local edits.
export async function prepareSaveProposal(token, owner, repo, files, message) {
  const project = await getRepoInfo(token, owner, repo)
  const base = project?.default_branch
  if (!base) throw new Error('Could not find the main version of this project.')
  const head = await getCurrentHeadSha(token, owner, repo, base)
  const branch = `yourkly-update-${crypto.randomUUID()}`
  await createBranch(token, owner, repo, branch, head)
  let expectedHeadSha = null
  for (const file of files) {
    try {
      const saved = await saveFile(token, owner, repo, file.path, file.draft, file.sha, message, branch)
      expectedHeadSha = saved?.commit?.sha
      if (!expectedHeadSha) throw new Error('The saved version could not be confirmed. Your edits are still on this computer.')
    } catch (error) {
      error.path = file.path
      throw error
    }
  }
  const pr = await createPullRequest(token, owner, repo, branch, message,
    `Yourkly update: ${message}\n\n${files.length} file${files.length === 1 ? '' : 's'} changed.`, base)
  if (!pr?.number) throw new Error('Your proposal could not be confirmed. Your edits are still on this computer.')
  if (pr.head?.sha !== expectedHeadSha) throw new Error('The proposal changed while saving. Your edits are still on this computer. Review the proposal on GitHub before continuing.')
  return { pr, files, label: message, expectedHeadSha }
}

export async function finishSaveProposal(token, owner, repo, proposal) {
  if (!proposal.expectedHeadSha) throw new Error('The reviewed version could not be confirmed. Your edits are still on this computer.')
  const result = await mergePullRequest(token, owner, repo, proposal.pr.number, proposal.expectedHeadSha)
  if (!result?.merged) throw new Error('Your proposal is waiting for review or checks. Your edits are still on this computer.')
  // Another tab may have edited a file while the save was in flight.
  for (const file of proposal.files) {
    const current = getDrafts(owner, repo)[file.path]
    if (current?.content === file.draft && current?.sha === file.sha) clearDraft(owner, repo, file.path)
  }
  return result
}
