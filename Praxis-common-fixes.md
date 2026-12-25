# Praxis 1.0: common fixes

Something went wrong. That happens to every team. Pick what fits.

## I’m behind

Cut scope before you cut sleep. Make one thing work, then stop.

### Get back on track today

1. Open the Cut Line for your week (at the end of this file) and drop those items.
2. Pick the one core task that unblocks your teammates and do it first.
3. Tell your team what you will and will not finish, and by when.
4. Still stuck? Ask in the group chat.

## Code broken

Read the first error in the browser console or the server terminal before changing anything.

### CORS error in the console

1. In the server, use the cors package: app.use(cors()).
2. Restart the server, then reload the page.
3. If the server is crashing, that can also show up as a CORS error. Check its log.

### 404 Not Found

1. Compare the address and method (GET or POST) in the page with the server route.
2. Check that the page calls the deployed server, not localhost.

### 500 Server error

1. Open the server log and read the first line that names your own file.
2. Check that every environment variable is set.
3. Check that the request body has the field names in your data contract.

### Merge conflict

1. Run git status to see which files conflict.
2. In each file, keep the right lines and delete the <<<<<<<, ======= and >>>>>>> markers.
3. Run the app, then git add the files and git commit.
4. To back out and start again: git merge --abort.

## Deploy failed

The build log says why. Scroll to the first error, not the last.

### The build fails on the host but works on your laptop

1. Run the build command on your laptop, for example npm run build.
2. Check the capital letters in file names and imports. Hosts usually care, some laptops do not.
3. Check that every package you import is listed in package.json.
4. Check that the host uses the right folder and Node version.

### It deploys but shows an error or a blank page

1. Add your environment variables in the host’s settings, then redeploy.
2. On the server, listen on process.env.PORT.
3. Open the browser console and look for a localhost address.

### The first request is very slow

1. Free servers sleep after about 15 minutes with no visitors, and take about a minute to wake. Open the /health link a minute before you demo.
2. A bot that only asks Telegram for messages gets no visitors, so it sleeps and stays silent. Use the webhook in the bot starter file.

## Teammate missing

Assume something came up, not that they quit.

### What to do

1. Send one friendly message that asks for a reply by a set day.
2. No reply by then? Tell a mentor in the group chat. This is not reporting on anyone.
3. Meanwhile, the rest of the team covers only the core tasks that block the gate.
4. Keep their branch. Do not rewrite their work unless the gate depends on it.

## How to ask in the group chat

Copy this, fill it in and send it. Never paste passwords, API keys or your .env file.

```
I am trying to:

What I expected:

What happened (paste the exact error):

What I already tried:

Link to the code or pull request:
```

## Cut Line by week

### Week 1: Setup

You can skip:
- The loading state on the first page
- The .env.example file (still keep .env out of Git)
- The pitch outline

Do not skip: A live link and the data contract.

### Week 2: Core Loop

You can skip:
- Detailed error messages and codes
- The written bug list
- Any second feature

Do not skip: One loop that works on the live link.

### Week 3: Polish

You can skip:
- The slow-connection check
- The plug-in, if the main loop is still shaky
- Animations and extra pages

Do not skip: A stable live product and a draft deck.

### Week 4: Demo

You can skip:
- New features of any kind
- Cosmetic bugs nobody will see in three minutes

Do not skip: A rehearsal and a backup video.