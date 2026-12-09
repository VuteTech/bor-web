---
title: "Why configuration management is not desktop policy"
author: "Blagovest Petrov"
author_url: "https://vute.tech"
date: 2026-12-09T14:00:00+02:00
tags: ["essay", "configuration management", "desktop", "policy", "cfgmgmtcamp"]
images: ["/images/social/configuration-management-is-not-desktop-policy.png"]
---

Every time I show Bor to people who run Linux infrastructure, the first question is the same: why not just use Ansible? Sometimes it is Puppet or Salt, but the shape of the question never changes. We already have mature tools that put machines into a known state. A desktop is a machine. Why does it need something else?

It is a fair question, and for years my own answer was that it doesn't. I managed desktops with the same playbooks I used for servers. It worked the way a screwdriver works as a chisel: well enough to finish the job, badly enough that you notice every time.

This essay is my long answer. The short one is that configuration management and desktop policy solve different problems that happen to share a file format.

## The assumptions a server lets you make

Configuration management grew up in the data centre, and it carries the data centre's assumptions with it:

- **The machine is reachable.** It has a stable address, it is powered on, and when it is not, that is an incident somebody is already looking at.
- **Nobody is sitting at it.** Changes arrive through the pipeline. A person editing a file by hand is the exception, and usually a mistake.
- **Drift is slow and accidental.** State wanders because of a forgotten hotfix, not because someone wants it to.
- **Root is on your side.** The people with administrative access are the same people who wrote the playbooks.
- **When in doubt, rebuild.** A machine that has drifted too far is replaced, not repaired.

Every one of these is reasonable for a server, and the tools are designed around them. A Puppet agent checks in every thirty minutes by default because thirty minutes of drift on a server is rarely a problem. Ansible pushes over SSH because the target is expected to be there when you call.

## What a laptop does to those assumptions

Now take a laptop.

It sleeps most of the day. It spends the week on hotel Wi-Fi behind NAT, where nothing can reach it and it can reach you only when it decides to. The run you scheduled for 02:00 happens to a machine with its lid closed.

Somebody is sitting at it, eight hours a day, and that person has opinions. They change the proxy, install a browser extension, turn off the screen lock because it is annoying. None of this is malicious. It is simply what people do with a computer that feels like theirs.

On many fleets that person can also become root. Developers get `sudo`, and a local administrator can edit any file your tool has written. So drift on a desktop is not slow and accidental. It is fast, deliberate, and made by someone who knows exactly which file to open.

And you cannot rebuild. The machine holds a working day, an open document and a person's patience.

A desktop breaks all five assumptions at once. Run a tool built on them and you get what I got: machines that were compliant at the moment of the last successful run, and unknown at every moment since.

## Converging is not the same as enforcing

This is the difference I find hardest to explain and most important to get right.

A typical configuration management tool **converges**. At the time of a run, it makes the machine match the description. Between runs, it makes no promise at all. If a user changes a managed setting a minute after the run, the setting stays changed until the next run, and the tool reports the machine as healthy for the whole interval, because the last thing it saw was success.

A policy system **enforces**. The setting is supposed to hold continuously, and a change to it is an event that deserves a reaction, not a difference to be cleaned up later. On Windows nobody confuses the two: Group Policy and Desired State Configuration both exist, and nobody manages a fleet of office PCs with the second one.

In Bor, every file the agent writes is watched. When a browser policy file, a polkit rule or a firewall zone is edited or deleted behind the agent's back, the agent restores it within seconds and reports what happened. The interesting part is not that the file comes back. It is that the server knows it was touched.

## The run is the wrong unit

Schedules are a poor fit for machines that are awake at unpredictable times. You can tighten the interval, but then four hundred laptops evaluate a full catalogue every few minutes to discover, almost every time, that nothing changed.

Bor's agent keeps a single outbound stream open to the server instead. Outbound matters: it works from behind NAT, from a home network, from a train. When a policy is released, connected desktops have it at once. A laptop that was closed for a week reconnects, tells the server the last revision it saw, and receives what it missed. There is no run to miss, because there are no runs.

## "Did it apply?" is not "is it compliant?"

After a playbook run you know that tasks returned `ok` or `changed`. That is a statement about the run. What an auditor asks is a statement about the machine: which desktops satisfy the screen lock policy right now, which do not, and since when?

You can build that on top of run reports, and many teams have. But it is a second system bolted onto the first, and it inherits the gap between runs. In a policy system, compliance is part of the model. Each node reports, per policy, whether its actual state matches what was released, and it reports again when that changes. The answer to "who is not compliant" is a filter in a list, not a log search.

## Policies have a lifecycle, and so do the people who write them

Server configuration lives in git and is reviewed by engineers. That workflow is good, and Bor's policies can be exported and imported as YAML bundles precisely so they can live there too.

But desktop policy is often owned by people who are not engineers: a security officer, a help desk lead, a compliance team. They need to see a policy as a form with named settings, save it as a draft, have it released deliberately, bind it to a group of machines, and find out later who changed it. They need roles that say who may edit and who may release. An audit log of policy changes is not a nice extra here. Under frameworks such as NIS2 it is the thing you will be asked to produce.

None of this is impossible with a git repository and a pipeline. It is just that you end up building the product around the tool.

## The desktop speaks its own languages

The last difference is the least glamorous. Desktop state is not mostly packages and services. It is Firefox and Chrome enterprise policies, dconf keys with locks so that GNOME greys the setting out, KDE's immutable configuration markers, polkit rules, Flatpak remotes, NetworkManager profiles, the hours during which a session may be opened at all.

Each of these has its own format, its own precedence rules and its own way of failing quietly. You can write them with a template module. What you do not get is a catalogue that knows a browser policy by name, validates the value before it leaves the server, and tells you on which machines it took effect.

## To be fair to the tools I still use

I do not want to overstate this.

On enforcement, one tool is already where I am arguing we should be. [mgmt](https://github.com/purpleidea/mgmt/) has no runs at all: every resource watches its own state, and a managed file that somebody edits is detected and put back because of an event, not because an interval expired. On converging versus enforcing, and on the run being the wrong unit, mgmt is on the same side of the argument as Bor, and it got there years earlier. What it does not try to be is a desktop product. Its resources are files, packages, services, users, containers and virtual machines. Its configuration is a program written in its own language, mcl. It has no catalogue of desktop settings, no per-policy compliance view, and no draft and release workflow for someone who is not an engineer. It solves the engine, and the engine is the smaller half of the problem.

Among the established tools, Salt comes closest to the model I am describing: its minions hold a connection to the master, and beacons and reactors can respond to a changed file. `ansible-pull` on a timer solves the reachability half of the problem. Modules exist for dconf and for most of the files above. A determined team can assemble file watching, compliance reports, a review workflow and a browser policy catalogue around a configuration management core, and some have.

At that point, though, they have written a desktop policy system. It is simply one that only they maintain.

And configuration management remains the better tool for what it was built for: provisioning a machine from nothing, installing the stack a developer workstation needs, managing servers. I still use it for all three. Bor's own agent is a perfectly good thing to roll out with a playbook.

## Two layers, not two rivals

The model I have settled on is the one Windows administrators have used for decades without thinking about it. One tool builds the machine. Another governs it for as long as a person uses it.

The first layer answers "what is on this machine?" and can afford to run occasionally. The second answers "what is this machine allowed to be?" and has to hold all the time, on a device that sleeps, travels and belongs to someone with an opinion.

Linux has had excellent tools for the first layer for twenty years. The second was the missing one, and it is the one Bor is for.

I will be making this argument in person, with a live demo, at [CfgMgmtCamp 2027](/blog/2026-11-02-bor-at-cfgmgmtcamp-2027/) in Ghent, in front of the people best placed to tell me where it is wrong. If you manage desktops with configuration management today and it works for you, I want to hear how. Come and find me there, or write in the [community channels](/community/).
