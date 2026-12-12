# CS326_GroupProject

| Name | GitHub Username |
| --- | --- |
| William Bae | willibae |
| Edelson Garcia | EmptyOffice |
| Alexandria Anderson | alexandriaan-hub |

Local Tennis Matchmaker in the Pioneer Valley area
- An application that connects tennis players in Amherst based on skill levels and schedule compatibility and also tracks court availability based on user input.
- This app addresses the frustrating process of finding well-matched hitting partners and the lack of visibility into public or campus court availability with the goals of fostering a more connected and active local community.
- Recreational tennis players, junior athletes, and campus clubs in the area can benefit from this app.

Working agreement:
- We will communicate using Discord.
- "Done" for a PR means passing review from at least one teammate.
- We will resolve disagreements by discussing in person and voting at the end.
- We will meet on Fridays at 1:20pm weekly.

## Instructions to run the server
- Clone the repository: `git clone https://github.com/EmptyOffice/CS326_GroupProject.git`
- Navigate into the directory: `cd CS326_GroupProject`
- Install dependencies: `npm install`
- Start your MongoDB database. The provided `.devcontainer/docker-compose.yml` runs it for you when you open the repo in the dev container (VS Code or GitHub Codespaces: "Reopen in Container"). The `MONGO_URL` in `.env.example` is already set up for that.
- Build the Tailwind CSS: `npm run build:css`
- Copy the environment file: `cp .env.example .env`, then set `SESSION_SECRET` in `.env` to a long random string. For example, `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` prints one. The full list of variables is under **Environment Variables** below.
- Start the server: `npm start`
- Visit the server at http://localhost:3000
- No seed step is required: the app starts with an empty database. Create an account at `/signup`. To make an account an admin, run `npm run make-admin -- <email>`.

## Environment Variables
The app reads three environment variables. Copy `.env.example` to `.env` to set them (`.env` is not committed to git).

| Variable | What it is | Working value in the dev container | If it is missing |
|---|---|---|---|
| `MONGO_URL` | MongoDB connection string | `mongodb://dev:devpassword@mongo:27017/tennis?authSource=admin` (already in `.env.example`) | Falls back to that same dev container value. Outside the dev container, set it to your own MongoDB, for example `mongodb://localhost:27017/tennis`. |
| `SESSION_SECRET` | Secret used to sign the login session cookie | Any long random string (for example 32+ random characters) | The server prints an error and exits, so copy `.env.example` to `.env` first. |
| `PORT` | Port the server listens on | `3000` | Defaults to `3000`. |

## Feature: Player Profiles Page
The Player Profiles page lets you create a tennis player profile and search through all the players that have signed up.

1. **Go to the profiles page:** Start the server and open http://localhost:3000. Click the **Find a Partner** button on the home page, or go straight to http://localhost:3000/profiles. All saved players show up as cards under **Players** at the bottom of the page.
2. **Create a player profile:** You need to be logged in first (see **Accounts and Login** below). If you're logged out, the form is replaced with a message telling you to log in or sign up. Each account can only have one profile, so if you already made one you have to delete it before making a new one. Fill out the **Create a Profile** form. Name, age (14-100), years played, and availability are required. Years played can't be more than your age minus 3. USTA rating (1.0 - 7.0) and USTA ranking are optional, so players without a USTA rating can still sign up. Contact (an email or phone number, up to 100 characters) is also optional, and it is only shown to logged-in players so they can reach you to set up a match. Click **Create Profile** and the new player's card shows up in the list. The profile is saved to our MongoDB database, so it will still be there after the server restarts.
3. **Search the directory:** In the **Search Players** form, type part of a name, part of a player's availability (like "weekend"), an exact USTA rating, and/or a max USTA ranking, then click **Search**. The list updates to only show matching players. Click **Clear** to empty the search boxes and show every player again. Note that a max USTA ranking only matches players who have a ranking, so unranked players are hidden when it is set.

## Sprint 3 Updates
* **Database Migration:** Replaced `profiles.json` with a MongoDB database using Mongoose (isolating database operations within the Repository layer.)
* **HTMX Integration:** Replaced client-side JSON fetching with HTMX (`hx-get`, `hx-delete`) (allowing the server to dynamically swap EJS partials into the UI without page reloads.)
* **Tailwind CSS:** Transitioned the frontend styling to Tailwind CSS (utilizing utility classes and breakpoints for a responsive, mobile-first design.)
* **Jest Test Suite:** Implemented automated testing using Jest and `jest.unstable_mockModule` to mock the repository layer and independently verify service rules and controller logic.

## System Diagram
This is the final system diagram of the application as it stands at the end of the course. A request enters through `server.js`, which runs the `/health` route first, then static files and JSON parsing, then the session (stored in MongoDB), then sets `res.locals.user`. After that it goes through a route, a controller, a service, a repository and a Mongoose model to MongoDB, and the answer comes back up as an `Ok` or `Err` result that the controller turns into an HTTP status and HTML.

- **Authentication (Sprint 4):** `routes/auth.js`, `authController.js`, `authService.js` and `usersRepository.js` handle signup, login and logout with bcrypt and sessions. The session is created in the controller, and the service never returns the password hash.
- **Authorization (Sprint 4):** `requireLogin` runs at the route and returns `401` when nobody is logged in. Ownership is checked in the service (`isOwnerOrAdmin`), which returns `403` for a non-owner and non-admin.
- **Sprint 5 changes:** contact is returned only to logged-in users, search can filter by availability, and each account can have one profile (`findByOwner`, `409` on a second one).
- **Layers stay intact:** routes never talk to the database, business rules live in the services, and all persistence lives in the repositories.

![System Diagram](./326_diagram_final.png)

## System Architecture

### Feature: Player Profiles API
The backend currently exposes API for managing player profiles at the `/api/profiles` route.

- **Fetching Profiles:** Sending a `GET` request to `/api/profiles` returns an HTML partial (via EJS) of all registered players, designed to be swapped directly into the DOM using HTMX. You can also append query parameters to filter the results (e.g., `?name=william`, `?availability=weekends`, `?ustaRating=4.5`, or `?ustaRanking=10`). A player's contact is only included when the request comes from a logged-in user.
- **Creating a Profile:** Sending a `POST` request to `/api/profiles` creates a new player. You have to be logged in, otherwise it returns `401`. The request body must be a JSON object containing `name` (string), `age` (number, 14-100), `yearsPlayed` (number, 0+, and at most age minus 3), and `availability` (string). You may also optionally include `ustaRating` (1.0 - 7.0), `ustaRanking` (positive number), and `contact` (string, up to 100 characters).
- **What Happens After:** The server's service layer intercepts the request to validate all fields. If the data is malformed or missing required fields, it returns a `400 Bad Request` with a descriptive error message. If the logged in user already has a profile, it returns `409 Conflict` and nothing gets saved. If the data is valid, the repository assigns the player a unique ID, saves the new profile to MongoDB, and returns a `201 Created` status containing the newly saved profile object.

### Health check

`GET /health` is a public endpoint for deployment monitoring. It needs no login, cookie, or token, and always returns `200 OK` with JSON:

```
$ curl -i http://localhost:3000/health
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"status":"ok","uptime":42,"timestamp":"2026-11-17T05:18:59.379Z"}
```

It lives in `routes/health.js` and is mounted in `server.js` above the session middleware, so it never requires a login. Keep any auth middleware below that line.

### Design Decisions

William Bae (Sprint 2): For handling errors in our backend, I decided to return custom success and error objects (like `{ ok: true }` or `{ ok: false, error }`) from our service file rather than throwing standard JavaScript errors and using try/catch in the controller. While using try/catch is the standard way to handle errors in Node.js, returning an object is better for our specific code because it forces us to explicitly check if a function worked (`if (!result.ok)`) before sending a response to the user. Also, a normal catch block can sometimes accidentally hide system crashes like spelling mistakes by treating them as user errors. By returning an error object on purpose, we get information as to why a validation failed without hiding bigger bugs.

William Bae (Sprint 3): When implementing HTMX for our search filter, I chose to construct the server's HTML response using EJS partial files rather than returning raw HTML template strings directly from the controller. While returning raw HTML strings (e.g., `res.send('<div>' + profile.name + '</div>')`) would have technically worked, we decided to use EJS partials because it enforces separation of concerns and provides built-in security for our matchmaker app. Specifically for our app, if someone registered a player name containing HTML tags, building an HTML string directly in the controller would allow that HTML to run in the page when the HTMX search results render, and it will break the layout or run unwanted code. EJS prevents this by automatically escaping a player's name, so it is the safer choice.

William Bae (Sprint 4): For the accessibility audit, I decided that after a player card is deleted, keyboard focus moves to the next card's Delete button (or the previous card's if it was the last one, or the "Players" heading if the list is now empty). The alternative was to always send focus back to the "Players" heading after a delete, which is simpler and common. I think our version is better for this app because deleting is something people repeat, especially an admin cleaning up old or test profiles, who sees a Delete button on every card. With focus on the next Delete button, they can just press Enter again. If focus always went to the heading, they would have to Tab back down through the list to find their place after every single delete, which gets slow with a long list of players. The cost of my approach is more code in public/app.js. It has to remember the card's neighbor before HTMX removes it and handle the edge cases (last card, empty list, next card has no Delete button) that the heading-only version never has to think about.

Edelson Garcia (Sprint 2): For the profiles page, I decided to have `profiles.ejs` render an empty `#profiles-list` and let `app.js` fill it in by fetching the JSON from `/api/profiles`. The alternative I'd say was to have the server pass the profiles into the EJS template and loop over them with `<% profiles.forEach(...) %>` kinda like some of the earlier exercises we did in the class, which is typically seen as a normal way to do it in Express. I think that our version is a bit better because the same JSON endpoint handles both the first load and every search, so searching or creating a profile updates the list without needing to reload the whole page, and the search boxes keep what you typed making it less frustrating for the user when searching/filtering. If we rendered the list on the server, every search would need a full page refresh, and the controller would need a second path that sends back HTML on top of the JSON one that `app.js` already uses right now. The cost of this design choice is that the list depends on JavaScript, so if `app.js` fails to load the page shows the forms but no players. This in my opninion is a fair sacraftice because every modern browser typically runs JavaScript and the forms already need it to submit.

Edelson Garcia (Sprint 3): For the MongoDB swap, I decided to rewrite `profilesRepository.js` so it has per-record functions (`getAll`, `findById`, `create`, `updateById`, `removeById`) that each just call one Mongoose method, instead of keeping how we had it in Sprint 2 where `getAll` loaded every profile and `save` wrote the whole array back. The alternative I'd say was to keep `getAll` and `save` and just point them at a Mongo collection, which would've been the quicker way to do it since the service was already using those two. I think per-record is a bit better for our app because creating a profile now only adds that one player with `Profile.create()`, and deleting only touches the one profile with that `_id`, instead of reading and rewriting every single player each time. It also gives every player a real `_id` from Mongo, which is what the delete button on the profiles page uses now. If we kept the whole array version, two people making profiles at the same time could kinda overwrite each other, since the second save would write back a list that's missing the first person, and saving would get slower and slower as more players sign up. The cost of my choice was that I had to change `createProfile` in the service to call `create()` instead of `getAll()` and then `save()`, so the swap wasn't 100% only in the repository like the assignment wanted, but in my opinion that's a pretty small change for what we get out of it.

Edelson Garcia (Sprint 4): for login, i decided to use server side sessions with express session stored in mongodb with connect mongo, instead of jwts that the client holds onto and sends with every request. the alternative i'd say was jwts, which i've used before in a personal mobile app project, since a mobile app doesn't deal with browser cookies so the app just saves the token and sends it each time. i think sessions are a bit better for this app though because our pages are server rendered with ejs and htmx, so the browser already sends the session cookie on every request, and we didn't need extra client code to attach a token to each fetch or htmx call. logging out actually works with sessions since the logout route deletes the session on the server, while a jwt would kinda keep working until it expires unless we built a blocklist. the cost of my choice is that every request has to look up the session in mongo, and someone who just got made an admin has to log out and back in before it shows up. in my opinion that's a pretty small tradeoff for how simple it keeps everything.

Alexandria Anderson (Sprint 2): For the client-side logic, I opted to ensure that USTA ratings and rankings are optional attributes by providing a default value for them when left unprovided. I chose to have these attributes contain a default "Unrated/Unranked" value in the case they were left unfilled. Alternatively, I could have filled these defaults with blank space, or made them undefined and passed them over to an if-else case that builds the player profile without these attributes entirely. However, the latter leads to a lack of consistency within the code and a need for further individual testing (in addition to the default profile with all fields present, 3 extra variations: missing unrated, unranked, or both). While this may keep the profiles as specific as possible, it might also hinder the simplicity of the code in the long run when these profiles may need to be passed to different functions and used elsewhere, as they'll also need to accommodate for multiple variations. Making the default value blank would remove the issue of needing further variations, but may confuse the user with its lack of clarity on why there is no value present. On the other hand, the option I chose avoids both of these potential issues while keeping both the code itself and what the user sees on the page clear and explicit about what information is and isn't present for each player.

Alexandria Anderson (Sprint 3): I decided to use Jest's unstable_mockModule to implement unit tests that mock the repository layer rather than implement integration tests that interact with MongoDB and the repository directly. Although integration testing could guarantee the most accuracy by testing the code directly without emulating anything, and may be able to catch errors and interact with behavior specifically related to the database itself, since we are only using a specific part of MongoDB, I found it more practical to implement unit tests that simply mock the environment. Additionally, since we're only checking the business logic from profilesService with these tests, I would even say it's more effective to isolate these functions from how they interact with the database, in order to be able to test the logic itself. Also, mocking the repository means nothing within the repository layer will actually be affected, meaning there will be no changes made to any of the actual information stored in the database, and no data left behind to clean up after testing.

Alexandria Anderson (Sprint 4): I chose to keep any resource ownership checks within the service layer, as opposed to placing them at the route level along with `requireLogin`, which checks whether a user is logged in or not before anything else specific to the user or profiles have been loaded. By keeping resource-related checks in the service layer and login checks at the route,  their responsibilities are kept separate and consistent, without having to repeat any authorization logic more than necessary, and every caller of the service must pass the ownership requirements, leading to better security. By using `isOwnerOrAdmin` to determine in the service layer both whether to show a profile's delete button in the player list and whether a profile can be deleted by a given user, the logic is simplified between listing and removing profiles, and no further checks are needed from the frontend. The alternative would have been to keep both types of authorization in the middleware/routes/controller, which could increase readability with everything in one place as well as block unauthorized requests before they can ever reach the service. However, to do this, the related resources would have to be loaded within the route, and it may still be possible to find loopholes around authorization if only the service is called directly.

## Accessibility Audit (Sprint 4)

We audited the Home page (`/`), the Player Profiles page (`/profiles`), and the Log In and Sign Up pages (`/login`, `/signup`) using only the keyboard, and measured color contrast on the rendered pages (normal and hover states) with a WCAG contrast checker. The target is WCAG AA (at least 4.5:1 for text).

### Fixes

| # | Area | What we found | What we fixed | How to check |
|---|---|---|---|---|
| 1 | Keyboard | Every link, button and input could be reached with Tab, but the focus indicator was only the browser's thin default outline, which is hard to see on the blue and green buttons. | Added one consistent 3px blue focus ring for all links, buttons, inputs and focusable headings (`:focus-visible` rule in `src/input.css`). It only shows for keyboard users, not mouse clicks. | Press Tab through each page. Every control gets a thick outline, in top-to-bottom order. On `/profiles`: the nav links, search fields, Search, Clear, the six create fields, Create Profile, then each Delete button you are allowed to use. On `/login` and `/signup`: the nav links, Email, Password, the submit button, then the link to the other page. |
| 2 | Focus after delete | Deleting a card removed the Delete button that had focus, so focus fell back to the top of the page (`<body>`). | `public/app.js` remembers the card's neighbor before HTMX removes it, then moves focus to the next card's Delete button (or the previous one if it was the last card, or the "Players" heading if the list is now empty). | Tab to a Delete button in the middle of the list and press Enter. Focus lands on the next card's Delete button. Delete every card and focus lands on the "Players" heading. |
| 3 | Focus after create | Disabling the Create Profile button while saving dropped focus to `<body>`. Errors appeared in an `alert()` pop-up. | Focus returns to the Create Profile button after saving. Errors now appear inline under the form in a `role="alert"` box that screen readers read out. | Fill the form with the keyboard and press Enter on Create Profile. Focus stays on the button. Submit with a required field empty to see the inline error. |
| 4 | Screen reader updates | Search results, new profiles and deletions changed the page silently, so screen reader users got no feedback. | Added a hidden live region (`#status`, `aria-live="polite"`) that announces "3 players found.", "No players found.", "Search cleared.", "Profile created for ...", "... deleted." and "Could not delete ..." | With a screen reader on (VoiceOver: Cmd+F5, NVDA on Windows), run a search or delete a card and listen for the announcement. Or watch the `#status` element in DevTools. |
| 5 | Labels | The three search inputs (name, rating, ranking) had only placeholder text and no `<label>`. | Added a `<label for>` for each search input (visually hidden with `sr-only`, so the layout is unchanged). The six create-form inputs already had visible labels. Delete buttons now say which player they delete (`aria-label="Delete <name>"`). | In DevTools, inspect a search input: the Accessibility pane shows its name ("Search by name", etc.). With a screen reader, Tab to a Delete button and it reads "Delete Alice Kim". |
| 6 | Contrast | Measured on the rendered page: Create Profile button 3.22:1, Delete button 3.81:1, Clear button on hover 3.96:1, "No profiles found" text 3.81:1. All below 4.5:1. | Create Profile: `green-700` (hover `green-800`). Delete: `red-700` (hover `red-800`). Clear: hover lightens to `gray-200` with `gray-800` text. "No profiles found" and form errors: `red-700`. Footer text darkened to `gray-600`. Input borders darkened to `gray-500` so the fields are visible. | Use a contrast checker (e.g. the WebAIM Contrast Checker, or the contrast ratio in Chrome DevTools' color picker) on each item, including while hovering. |
| 7 | Focus ring on the nav bar | After the nav bar was added to every page, the blue focus ring on nav links and buttons was almost invisible against the blue nav (1.30:1). | Nav links and buttons get a white focus ring instead (5.25:1 against the nav), in `src/input.css`. | On any page, Tab into the nav (PV Tennis, Players, Log in / Sign up or Log out). The focused item has a clear white outline. |
| 8 | Log In and Sign Up pages | Both forms already had a real `<label for>` on Email and Password, the password hint is linked with `aria-describedby`, and errors show in a `role="alert"` box. One problem: pressing Enter on the submit button with a wrong password disabled the focused button and dropped focus to `<body>`. | `public/auth.js` puts focus back on the submit button after a failed login or signup. | On `/login`, Tab to **Log In** with a wrong password and press Enter. The error appears under the form and focus stays on the button. |

### Contrast after the fixes (measured on the rendered page)

| Element | Normal | Hover |
|---|---|---|
| Search button (white on blue-600 / blue-700) | 5.25:1 | 6.83:1 |
| Clear button (gray-800 on gray-300 / gray-200) | 9.96:1 | 11.85:1 |
| Create Profile button (white on green-700 / green-800) | 4.95:1 | 7.13:1 |
| Delete button (white on red-700 / red-800) | 6.42:1 | 8.36:1 |
| "Find a Partner" link (white on blue-600 / blue-700) | 5.25:1 | 6.83:1 |
| Card body text (gray-600 on white) | 7.56:1 | n/a |
| Availability text (gray-500 on white) | 4.84:1 | n/a |
| "No profiles found" / error text (red-700) | 6.42:1 | n/a |
| Footer text (gray-600 on gray-50) | 7.23:1 | n/a |
| Nav links and "Logged in as" text (white on blue-600) | 5.25:1 | n/a |
| Nav Sign up / Log out button (blue-700 on white / blue-100) | 6.83:1 | 5.60:1 |
| Log In button (white on blue-600 / blue-700) | 5.25:1 | 6.83:1 |
| Create Account button (white on green-700 / green-800) | 4.95:1 | 7.13:1 |
| "Sign up" / "Log in" links under the forms (blue-700 on white) | 6.83:1 | n/a |
| Login / signup error text (red-700 on white) | 6.42:1 | n/a |

## Accounts and Login (Sprint 4)
Players can now make an account and log in. Accounts are saved in MongoDB and passwords are hashed with bcrypt, so the real password is never stored.

1. **Set a session secret:** Copy `.env.example` to `.env` and change `SESSION_SECRET` to any long random string.
2. **Sign up:** Click **Sign up** in the top nav or go to http://localhost:3000/signup. Enter an email and a password with at least 8 characters, then click **Create Account**. Every new account starts as a **member**.
3. **Log in:** Click **Log in** in the nav or go to http://localhost:3000/login. Once you are logged in the nav shows your email and a **Log out** button.
4. **Make an admin account:** Sign up normally first, then run `npm run make-admin -- you@example.com`. Log out and log back in so your session picks up the admin role.

Auth routes:
- `POST /auth/signup` creates an account and logs you in
- `POST /auth/login` logs you in
- `POST /auth/logout` logs you out
- `GET /auth/me` returns the logged in user or 401 if nobody is logged in

Why we went with sessions instead of tokens: our app is server rendered with EJS and HTMX, so the browser already sends a cookie with every request and we don't need any extra code on the client to attach a token. Sessions are stored in MongoDB with connect-mongo, so logging out actually ends the session on the server and it survives a server restart. The cookie is httpOnly and sameSite lax so page scripts can't read it.

## Authorization (Sprint 4)
Profiles can only be deleted by their owner or an admin. A non-admin and/or non-owner attempting to do so will be blocked by a 403 error. This can be tested both in the browser and using curl commands:

### Using browser:
1. Follow the instructions on creating an account and signing in as detailed above in **Accounts and Login**.
2. Once you've created and logged into an account, register a profile under the /profiles page.
3. Log out and make another account, following the same instructions as when making the first account.
4. While logged into the new account, check the /profiles page. Under the list of players, it should not be possible to delete the profile created under the first account.

### Using curl:
1. Sign up for an account by pasting the following command, replacing `"USER@email.com"` and `"PASSWORD"` accordingly if you wish:
  `curl -i -X POST http://localhost:3000/auth/signup \
    -H "Content-Type: application/json" \
    -d '{"email": "USER@email.com","password": "PASSWORD"}' \
    -c cookies.txt`
2. Log in using the same email and password from above:
  `curl -X POST http://localhost:3000/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"USER@email.com","password":"PASSWORD"}' \
    -c cookies.txt \
    -b cookies.txt`
3. Create a profile:
  `curl -i -X POST http://localhost:3000/api/profiles \
    -H "Content-Type: application/json" \
    -b cookies.txt \
    -d '{"name": "Test","age": "25","yearsPlayed": "0","availability":"Weekends"}'`
4. Log out of your current account:
  `curl -i -X POST http://localhost:3000/auth/logout \
    -b cookies.txt \
    -c cookies.txt`
5. Create another new account using the same command as step 1, with a different email and password than the first.
6. Log into this account using the same command as step 2.
7. View the list of profile ids, and find the ID of the profile you made in step 3 listed under `data-profile-id="..."`:
  `curl -i http://localhost:3000/api/profiles`
8. Attempt to delete the other account's profile by replacing `PROFILEID` with the ID you just copied from the previous step:
  `curl -i -X DELETE http://localhost:3000/api/profiles/PROFILEID \
    -b cookies.txt`
  The server should return a 403 error.

Additionally, three new tests have been implemented for these new authorization rules: "removeProfile successfully deletes a profile when attempted by an admin", "removeProfile successfully deletes a profile when attempted by an owner", and "removeProfile throws a 403 error when deletion is attempted by a non-owner and non-admin". To run these tests, enter `npm test` in the terminal as detailed in **Testing** below, and they will be included as part of the test suite.

Since old profiles can only be deleted by an admin, test data needs to be cleared, or make-admin has to be used.

## Profile Rules (Sprint 5)
Two rules were added for making profiles:
- Only logged in users can make a profile. When you're logged out, the **Create a Profile** form doesn't show and you get a message with links to log in or sign up instead.
- Each account can only have one profile. Trying to make a second one shows the error "You already have a profile, delete it first if you want to make a new one" and the server returns `409`.

How to check:
1. Log out and go to http://localhost:3000/profiles. The create form is gone and the log in / sign up message shows instead.
2. Log in, create a profile, then try to create another one. The second one is blocked with the error above.
3. Delete your profile and create one again. It works since you don't have one anymore.


## Testing
To run the automated tests for this application, run the following command in your terminal:
`npm test`

The tests run without a database and without any environment variables set (the repository is mocked) and are in `__tests__/`:
- `profilesService.test.js`: profile validation (including boundary values for age, years played and USTA rating, and the contact field), search (name and availability), delete, who can see a player's contact, and the authorization rule (owner, admin, and a non-owner getting `403`)
- `health.test.js`: `GET /health` returns `200` JSON with `status: "ok"` and works with no cookie
- `authService.test.js`: signup and login rules (missing email or password, short passwords, duplicate emails getting `409`, new accounts always being members, wrong passwords getting `401`, and the password hash never being sent back)
- `profileLimit.test.js`: the one profile per account rule (creating works when you have no profile, a second profile gets `409`, and an invalid form still gets `400` first)
