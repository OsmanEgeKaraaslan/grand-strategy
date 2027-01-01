# Manual playtesting

Use [local development settings](DEVELOPMENT.md) and disposable test accounts. For automated
coverage, see [campaign scenarios](../backend/src/test/java/com/reach/strategy/ai/application/ComputerCampaignScenariosIT.java).

## Grand Campaign

1. Sign in with separate accounts in two browser profiles. Create a two-player Grand Campaign,
   join with the invitation code and choose the Empire of Kodor and the Empire of Porvolo.
2. Start as host. Check that both players see the same map and that eight other seats are computer-controlled.
3. Select a city and inspect its workforce and projected income. If funds permit, order a workshop.
   Check that the other player cannot issue orders during the host's turn.
4. End the host's turn, then the guest's. Allow the computer nations to act. They may finish between
   screen refreshes. Check that the round increments once and control returns to the host.
5. Compare the treasury with the round report. Inspect a completed workshop and check the next
   income projection. Over several rounds, look for recruitment, construction and diplomatic activity.
6. Offer a pact to a computer nation. Check its response after it plays. If a war occurs, inspect
   movement restrictions, battle losses, retreat destinations and any sieges in the history.
7. Repeat with a third account and the Empire of Kalirferstgrad. Expect seven computer seats.
   In a coalition peace conference, revise a proposal and check that earlier approvals do not
   carry over. Confirm that play resumes after the conference closes.

## Manual account and security test (Phase 15)

Needs a Supabase project with the redirect URLs in [local setup](DEVELOPMENT.md) (and, to see the emails, Confirm email on —
the built-in sender is enough locally).

1. **Sign-up consent**: on *Register* the button refuses until the Terms checkbox is ticked; the
   legal links open `/legal/terms`, `/legal/privacy`, `/legal/cookies` (version 1.0, with the
   operator's name and contact address). After confirming the email and signing in, no acceptance screen appears.
2. **Existing account**: sign in with an account created before Phase 15 — the *Before you play*
   screen appears; accept it and the dashboard opens.
3. **Resend confirmation**: register a second address, use *Resend confirmation email* (then wait a
   minute); on *Sign in* with the unconfirmed address the resend button also appears.
4. **Forgot password**: *Forgot your password?* → any address shows the same "If an account
   exists…" message. Open the email link → *Choose a new password* → saved, signed in. Open the same
   link again → "This link is invalid or has expired".
5. **Change password**: header *Account* → wrong current password is refused; right one changes it.
6. **Delete account**: while in a lobby → refused with the number of unfinished games. In an account
   without unfinished games: password + `DELETE` → signed out, *Account deleted* page; the old handle's
   profile is gone, a former friend no longer lists it, finished matches show `Deleted#…`. Sign in
   again with the same email → signed out at once (account deleted). Remove the user in Supabase
   (PRODUCTION_READINESS.md §5.4).
7. **Rate limit**: type quickly in player search more than 30 times a minute → "You are doing that
   too often".

## Manual social test (Phases 12–13)

Use three separate authenticated sessions — e.g. a normal window, a private window and a second
browser — each signed in with its own account (A, B, C).

1. **Profiles.** In each window open your name in the header → *Profile settings*: pick a username
   (try `admin` → reserved; try another window's username in capitals → already taken), an emblem and
   whether your recent matches are public. The dashboard note disappears once a username is chosen.
2. **Friends.** In A's *Social → Friends* search B's username (exact, or its first three letters) and
   press *Add friend*. B's bell shows 1 unread; B accepts in *Friends* (or C declines a request from A).
   Both lists now show each other; open B's profile from A (relation *Friend*). Try blocking C from A:
   C can no longer send A requests.
3. **Private game by invitation.** A creates a private game (Grand Campaign, 2 players). In the lobby's
   *Invite friends* card A invites B. B sees it in *Social → Invitations* (and the bell), presses *Join*
   and lands in the lobby. Both choose different nations; A starts. B's bell says the game started.
4. **Resume.** Close B's tab, reopen the dashboard: *My active games* shows the game with B's faction,
   round and *Your turn* when it is B's turn; *Resume* opens it where it was.
5. **In-game social.** Inside the game open the *Social* icon in the left toolbar: friends, requests,
   invitations, games and Quick Match open over the map; select an army first and check that the
   selection and camera are unchanged after closing the window.
6. **Quick Match.** In A press *Find a match* (dashboard or in-game). The card says *Searching for an
   opponent…* without any time estimate and offers alternatives; cancel and search again. After unblocking A in C, press
   *Find a match*: both see *Match found* with both factions and *Play now*; exactly one new game with
   eight computer nations appears in both game lists. Close A's tab before pressing *Play now*, sign in
   again: the same match is offered, not a new search.
7. **Expiry.** Start a search in one window and close it; after about 90 seconds a new searcher is
   not paired with it, and the closed window shows *Your last search stopped…* when reopened.
