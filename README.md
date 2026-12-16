# Odómetro

A car dashboard for your Claude Code tokens. The more tokens Claude uses, the faster the
car goes. When Claude stops, so does the car.

![The dashboard at sunset, with made-up numbers](docs/painel.jpg)

It is a local web page with no dependencies, only Python's standard library and plain
JavaScript. The interface is in European Portuguese.

## Run it

You need Python 3.9 or newer, and Claude Code must have been used on the same computer.

```
git clone https://github.com/samaral79/odometro.git
cd odometro
python3 odometro.py
```

Then open <http://localhost:7777>. To see the numbers without the page, run
`python3 odometro.py --print`.

It was made and tested on Fedora with Firefox. Other systems have not been tested.

## What you see

- **Big dial:** tokens per minute, averaged over the last five minutes. Below it are your
  total and today's tokens.
- **Small dials:** tokens written by Claude per minute, and today compared with your
  record day.
- **Screen:** how far you have driven from Lisbon. One million tokens is one kilometre.
- **City:** one building per day, as many as fit, taller on days with more tokens. The sky
  follows the time of day in Lisbon.
- **Cars with a light on the roof:** your other active Claude Code sessions.

## Projects

The **Projetos** tab shows which projects used your tokens, as distances on road signs.

![The projects tab, with made-up projects](docs/projetos.jpg)

A project is the folder Claude was working in. Git worktrees count towards the original
repository. Conversations outside any project are on the brown sign, by title.

Claude Code deletes old session logs. Their tokens stay in your total, but they can no
longer be matched to a project. The blue sign tells you how many there are, and in the
city they become the **Bairro antigo** (old quarter).

## City

The **Cidade** tab is a 3D city built from your tokens, in the style of Minecraft. Each block
is 250,000 tokens, and each project has its own buildings. When Claude is working, new
blocks fly out of the vault and land while you watch. **Ver crescer** builds the whole city
again from your first day.

![The token city in 3D at dusk, with made-up projects](docs/cidade.jpg)

Tokens are also the city's money. The vault fills when Claude uses tokens and when people
pay taxes, and it pays for three services:

- **Power station:** click it to go inside. It starts with three turbines, which you can turn on
  and off or upgrade. The city needs more light in the evening.
- **Water station:** the same, with pumps. The city needs more water in the morning and at
  dinner time.
- **Sewer:** pipes get blocked over time. Break the blockages yourself or leave them to the
  cleaning crew.

![Inside the power station, with three wooden turbines](docs/central.jpg)

### Token factory

The tallest building is Anthropic's token factory, a mint for the city. The tokens Claude
uses fly from its roof to the vault, and each press inside adds 5% more to the city's money.
You can buy up to ten presses, or click one to mint by hand. Without power they stop.

![Inside the token factory, with a press and conveyor belts](docs/fabrica.jpg)

### The neighbours

If you also use OpenAI's Codex on this computer, OpenAI moves in next to the factory: a
glass lobby with a black tower that gains a floor for every 2.25 million tokens Codex has
used. Its beacon lights up while Codex is working. Hover over it to compare the two.

On the other side of the factory stands a museum of your tokens, with one floor for every
month you've used Claude Code. Each floor is laid out like a calendar: one plinth per day, with
a gold sculpture as tall as that day's usage. The biggest day of the month gets a velvet rope.

### Server room

The factory also has a server room. Each rack stands for 100 million tokens, so the room
fills up as you use Claude. Click a rack to see which projects and days it holds. Now and
then one overheats: click it three times to cool it down and earn tokens. One wall shows your total and the other your tokens per day.

In the middle is Clawd, and Clawd is Claude. He types while Claude is working and sleeps
when it stops. Every Claude Code session open right now walks around the room as a small
Clawd with its project's name, and the projects that are resting sleep on top of their own
rack. Click Clawd to hear what he has to say, five times for a party, or hold the button
down to pet him. You can also chat with him: Claude Haiku plays Clawd, through the
`claude` command and your own Claude Code login, so it uses a little of your plan's limits.
Without it, Clawd answers a few questions on his own. Catch the tokens he throws to add them to the vault.
There is another small Clawd on the factory roof.

Click a rack to go inside. Each drawer holds one project's tokens from one day, the
project's Clawd has its bed there, and every rack hides one forgotten token a day.

![The server room, with Clawd in the middle and two sessions walking around](docs/servidores.jpg)

### Underground

Choose **Ir para o underground** to go below the city. Hold the mouse button on any block to
break it. There is coal, iron, token ore, diamonds and chests to find, and new ore every
day.

![The sewer under the city, with ore, mushrooms and torches](docs/underground.jpg)

- **Floors:** dig from the sewers down to the caves and then the lava. Deeper is richer, but
  the rock is harder.
- **Pickaxe:** upgrade it from wood to diamond to break blocks faster.
- **Miners:** hire up to ten. They bring in tokens even while the page is closed.
- **Creatures:** click them to squash them for a reward.

Machines start at level 1, made of wood, and go through stone, iron, gold and diamond. Each
level serves more people and costs more. At first they are enough for the day but not for
the busiest hours. When you need more machines, make the room bigger: each station can have
up to 12.

The population grows in two ways. The city gets one block for every 250,000 tokens Claude
uses, and every four blocks have room for one person. You can also build wooden houses with
the city's money, for 150 people each. People move in while the city is a good place to
live, and leave if it is not. They pay taxes, but they also need light and water.

If something is missing, or taxes are high, people get angry and protest in the centre.
Automatic mode turns machines on and off for you, but upgrades are up to you.

The city and every room inside it are drawn in 3D with WebGL 2, with perspective and shadows
from the sun. Your browser needs WebGL 2 turned on; if it is off, the other tabs still work.
On a slow computer, add `?sombras=nao` to the address to turn the shadows off.

Drag to turn the view around and tilt it. Drag with the right mouse button or with Shift held
to move, and scroll or pinch to zoom. On a touchscreen, one finger turns and two fingers move
and zoom. The arrow keys move, Q and E turn, Page Up and Page Down tilt, + and − zoom, and Esc
takes you back to the surface. Rooms only turn as far as their walls allow.

This is only a game, kept apart from your real numbers. Running the city does not use any
real tokens, and what you mine or spend never changes the other tabs. Its state is saved in
your browser.

## Driving

Steer with the left and right arrows, or A and D. With a mouse or touchscreen, turn off
**Piloto automático**, then press the side of the road you want to move to. There is no
accelerator, because Claude sets the speed.

If you hit another car, it goes flying and you slow down. The autopilot takes over after
10 seconds without steering, or when you switch to another window.

## How it counts

The total is meant to match the **Stats** screen in Claude Code's `/config`. It adds
`~/.claude/stats-cache.json` to the newer session logs in `~/.claude/projects`. Days are
in UTC, as in Claude Code.

This total is higher than the number of tokens in unique replies. Claude Code can write
one reply on several log lines, and each line is counted. Tokens read from the cache are
counted too.

## Privacy

The server only listens on `127.0.0.1` and only reads your logs. The page receives totals,
project folder names and conversation titles, never the text of your conversations.
From Codex it only reads how many conversations there are, their token counts, dates and
the last model used.

The one thing that leaves your computer is the chat with Clawd. When you send him a message,
it goes to Claude through Claude Code, with your recent messages to him, today's totals,
your record day, the names of your active and largest projects, and a few numbers from the
city. Claude runs with no tools, no MCP servers, none of your settings or `CLAUDE.md`, and
nothing is saved. Only the page itself can start a chat, at most 12 messages a minute. Check the **Projetos** and **Cidade** tabs for names before
you share a screenshot.

## Start it with your computer

On Linux with systemd, edit the path in `odometro.service` if you cloned the project
somewhere other than `~/Projects/odometro`. Then run:

```
mkdir -p ~/.config/systemd/user
cp odometro.service ~/.config/systemd/user/
systemctl --user enable --now odometro
```

## Tests

```
python3 -m unittest
node --test test_*.mjs
```

## License

Copyright (C) 2026 samaral79. Released under the [GPL-3.0](LICENSE).

This is a personal project, provided as is, without any warranty: see sections 15 and 16 of the
license. You use it at your own risk. The code is all here and has no dependencies, so read it
before you run it if you have any doubts about what it does. It is not made, sponsored or endorsed by Anthropic or OpenAI. Anthropic, Claude and
Claude Code are trademarks of Anthropic, and OpenAI and Codex are trademarks of OpenAI. Their
names appear here only to say which tools the odometer reads.
