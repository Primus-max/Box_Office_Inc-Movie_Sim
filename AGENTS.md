# CineVerse fork workflow

## GitHub destinations

- Use `Primus-max/Box_Office_Inc-Movie_Sim` for pushes, Issues, pull requests, comments, and repository settings. Verify the destination before each write.
- Use `SRV30/Box_Office_Inc-Movie_Sim` as the read-only upstream. Use `git fetch upstream` and inspect the incoming changes before integrating them into `dev`.
- Pass `--repo Primus-max/Box_Office_Inc-Movie_Sim` explicitly to GitHub CLI commands that write Issues or pull requests. For pull requests, select branches in this fork, with `dev` as the base. For GitHub API writes, use explicit routes under `repos/Primus-max/Box_Office_Inc-Movie_Sim/`.
- Set up the pre-push hook and repository destinations in each local checkout. Keep Git and GitHub CLI configuration scoped to this checkout.

```sh
git config --local core.hooksPath .githooks
git config --local protocol.disabled.allow never
git remote set-url --push upstream disabled://upstream
git config --local remote.pushDefault origin
git config --local branch.dev.pushRemote origin
gh repo set-default Primus-max/Box_Office_Inc-Movie_Sim
```
