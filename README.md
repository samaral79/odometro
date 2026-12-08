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
- **City:** one building per day, as many as fit, taller on days with more tokens. The sky follows
  the time of day in Lisbon.
- **Cars with a light on the roof:** your other active Claude Code sessions.

## Driving

Steer with the left and right arrows, or A and D. You can also press the side of the road
you want to move to. There is no accelerator, because Claude sets the speed.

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
never the text of your conversations. Nothing is sent to the internet.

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
node --test test_conducao.mjs
```

## License

[GPL-3.0](LICENSE). This is a personal project, not made or endorsed by Anthropic.
