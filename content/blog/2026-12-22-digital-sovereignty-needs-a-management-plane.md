---
title: "Digital sovereignty needs a management plane"
author: "Blagovest Petrov"
author_url: "https://vute.tech"
date: 2026-12-22T10:00:00+02:00
tags: ["essay", "digital sovereignty", "public sector", "desktop", "policy"]
images: ["/images/social/digital-sovereignty-needs-a-management-plane.png"]
---

On 19 September the State Chancellery of Schleswig-Holstein announced that its staff now work on Linux. More than two hundred desktops, in the office of a head of government, in a state that is moving around 30,000 workplaces off Microsoft software. In April, the French state's digital directorate, DINUM, announced that it is leaving Windows for Linux on its own workstations, and that every ministry has to produce a plan for reducing its non-European dependencies. The first item on the list those plans must cover is the workstation.

I have waited a long time to read news like this, and I do not want to be the person who spoils it. But there is a question that the press releases do not answer, and it is the one that decides whether these migrations are still standing in ten years.

When the Windows desktops are gone, what replaces Group Policy?

## The half that gets announced

A migration away from Microsoft has a visible half. It is the half you can photograph: LibreOffice instead of Office, Open-Xchange and Thunderbird instead of Exchange and Outlook, Nextcloud instead of SharePoint, and eventually a Linux desktop instead of Windows.

This half is hard work. Schleswig-Holstein moved its mail system in six months and finished in October 2025. By December of that year almost 80 percent of its workplaces had LibreOffice as the office suite. Nobody who has migrated a mail system for one company will read those sentences lightly.

But it is also the half with a clear shape. For each product there is a replacement with a name, a vendor, a support contract and a reference customer. You can put it in a table with two columns.

## The half that does not fit in the table

Now try to put Active Directory in that table.

Active Directory is not one product. To the people who run a Windows fleet it is at least three things. It is identity: who you are, proved by Kerberos, looked up in LDAP. It is the directory of machines: which computers exist and which unit they belong to. And it is Group Policy: what each of those computers and users is allowed to be.

The first has a good answer in open source. FreeIPA, Samba and Univention have been doing identity for years, and the Schleswig-Holstein programme lists "a new open-source-based directory service" among its work areas.

The third has no line in the table. Group Policy is the reason an administrator in a ministry can say, and prove, that every desktop locks after five minutes, that no browser accepts an unapproved extension, that USB storage is blocked in one department and allowed in another, that the disk is encrypted and the recovery key is somewhere safe. It is so ordinary on Windows that nobody lists it as a product. It is simply how the fleet stays a fleet.

Replace the operating system and that layer does not come with you. The desktops still boot, the users still log in, and the documents still open. What quietly disappears is the ability to decide something once and have it hold on thirty thousand machines.

## The Gendarmerie and Munich got there first

Two public bodies in Europe ran Linux desktops at scale long before it was fashionable, and both had to face this.

The French Gendarmerie started moving to its own Ubuntu-based system, GendBuntu, in 2008. By June 2024 it ran on 97 percent of its workstations, a little over 103,000 machines. It is the most successful Linux desktop deployment in the European public sector, and it is still there.

The city of Munich had migrated around 15,000 desktops to LiMux by 2013. To manage them it combined an automated installer, FAI, with configuration stored in LDAP and a web front end, GOsa, to edit it. In 2017 the council voted to go back to Windows. The reasons are still argued about, and many observers consider them political rather than technical. I will not pretend that a better policy tool would have saved LiMux.

What I notice is something the two have in common. Each had to build its own management layer, because there was nothing to adopt. The Gendarmerie had the engineers and the continuity to keep theirs alive for nearly two decades. Munich's became one more thing that only Munich maintained, and one more argument for the people who wanted to leave.

That is the pattern I worry about. Not that the next migration fails on day one, but that every administration builds a private answer to the same question, and each of those answers is one retirement or one election away from being unmaintained.

## The management plane is where control actually sits

The sovereignty debate is mostly held in terms of data. Where is it stored? Which court can order it handed over? In June 2025 a Microsoft France executive told the French Senate, under oath, that he could not guarantee that data of French citizens would never be passed to US authorities without French consent. That sentence did more for open source in government than a decade of advocacy.

But think about what a management plane is. It is the system that can change the configuration of every desktop in the organisation. It decides which certificates are trusted, which software repositories are used, which firewall ports are open, who may log in and when. Whoever operates it does not need to ask for your data. They can reconfigure the machines that hold it.

So the management plane is not an accessory to the sovereignty question. It is the question in its purest form. And this is where a migration can go wrong in a way that looks like success: it is entirely possible today to enrol Linux desktops in a device management service run from a public cloud in another jurisdiction. You would have a sovereign operating system on every desk, governed by a console you do not control.

The support call belongs here too. On the first morning after a migration somebody cannot print, and the helpdesk wants to see the screen. Many of the usual tools for that relay the session through servers run by their vendor. For those minutes a civil servant's screen, and often the mouse and keyboard, pass through infrastructure the administration does not operate. This rarely comes up in a migration plan, because it is filed under helpdesk.

## Requirements for a sovereign management plane

If I write down what the word should mean for this layer, I get a short list.

- **You run it.** On your own hardware or with a provider you chose, with no dependency on a service you cannot inspect. It has to keep working if a vendor disappears or a licence is not renewed.
- **You can read it.** Open source, under a licence that keeps it open, so that the thing with authority over every desktop can be audited by the people who answer for it.
- **It does not report elsewhere.** The inventory of a government's desktops is sensitive in itself. It belongs in the administration's own database and nowhere else.
- **Its cryptography follows European guidance.** For a German agency that means BSI TR-02102. Across the member states it means the SOG-IS agreed mechanisms. Agents and server should authenticate each other, and the choice of algorithms should be something you can show an assessor.
- **Support sessions stay inside it.** Seeing a user's screen or opening a terminal on their machine is the most direct access there is. It should run through the administration's own server, and the person at the desk should know who is asking and why, and be able to refuse.
- **It limits its own administrators.** An account that can change every desktop is worth stealing, and worth misusing. For the sensitive steps it should be possible to require a second person.
- **It keeps evidence.** NIS2 asks essential and important entities for access control, for policies on the use of cryptography, and for the ability to demonstrate both. Who changed which policy, when, and which machines complied is not a reporting extra. It is the answer to the audit.
- **It can be evaluated.** The EU's certification scheme, EUCC, is built on Common Criteria. A product that wants to be bought by a ministry should be designed so that it can go through one: least privilege, validated input at every boundary, a documented development process.
- **It can be operated by someone who is not a developer.** Group Policy is used by administrators and security officers, not by programmers. A replacement that requires writing code will be replaced in turn.

None of this is exotic. It is roughly what Active Directory would look like if it were designed today by someone who had to hand the keys to the customer.

## Bor measured against this list

This is the layer I am building [Bor](/) for, so I should say plainly how it measures against my own list.

Bor is a server you run yourself, one binary and a PostgreSQL database, and an agent on each desktop. It is licensed under the [AGPL](/blog/2026-10-16-bor-moves-to-agpl/) and developed in the EU. It connects to the directory you already have, whether that is Active Directory, FreeIPA or plain LDAP, and a domain-joined machine can enrol with its Kerberos ticket.

Policies are forms with a draft and a release step. Every change lands in an audit log, and every desktop reports per policy whether it complies.

[Version 0.11.0](/blog/2026-12-12-bor-v0110-release/), released ten days ago, closed several of the gaps I would have had to admit to here:

- **Support sessions.** An operator can [see a user's screen](https://docs.getbor.dev/latest/user-guide/desktop-assistance/) from the Bor console and, with a separate permission, use the mouse and keyboard. The session runs through your own Bor server. The user is asked every time, sees the operator's name and reason, and can end it at any moment. There is no mode that skips the question, and the picture is never recorded. For repairs there is a [remote shell](https://docs.getbor.dev/latest/user-guide/remote-shell/), which also asks the user unless you configure it otherwise. Both are off until you switch them on.
- **A second person.** You can require one before a remote session, before a disk recovery key is revealed, and before a change to a released policy is published.
- **Your own chain of trust.** Agents authenticate with certificates from a certificate authority on your server. That authority can now be [certified by the PKI your administration already has](https://docs.getbor.dev/latest/configuration/tls/#run-the-bor-ca-under-an-external-authority), and its key does not leave the server. Passwords and keys that policies need can stay in your own Vault or OpenBao.
- **Cryptography you can show.** Agent connections use [post-quantum key exchange](/blog/2026-12-08-post-quantum-bor-v0110/), so traffic recorded today is protected against a future quantum computer. Every desktop also reports which algorithms it is configured to use, from SSH and VPN to disk encryption.

What Bor covers today is on the [front page](/#section4): browsers and mail clients, GNOME and KDE settings, what sandboxed applications may access, Wi-Fi and VPN, the SSH server, the system-wide cryptography profile, polkit, the firewall, services, SELinux and AppArmor, software updates, packages, Flatpak, login hours and disk encryption.

And here is what it is not. It is not certified. The cryptography follows FIPS 140-3 and BSI TR-02102 by design, but no laboratory has confirmed that, and the FIPS module in the v0.11.0 packages is still going through its own validation. Desktop assistance needs a Wayland session of GNOME or KDE Plasma. Bor has not managed thirty thousand desktops. It does not have the twenty-five years of settings that Group Policy has accumulated, and anyone who tells you their product does is not being straight with you. It is a young project doing the unglamorous part of a problem that mostly gets discussed in terms of office suites.

It is also not the only effort. The [EU OS](https://eu-os.eu/) community project is drafting a blueprint for a public-sector Linux desktop and has put fleet management in its design from the start, which is exactly the right instinct. I would much rather argue about how this layer should work than about whether it is needed.

## Find the page in your migration plan

If you are in an administration that is planning this move, or advising one, there is a simple test. Look for the page that says how a security setting decided on Monday reaches every desktop by Tuesday, how you will know which machines did not get it, and who else in the world could change it.

If that page exists, the migration has a management plane. If it does not, what you have is a plan to install Linux thirty thousand times.

The first half of digital sovereignty is choosing software you are allowed to keep. The second half is being able to govern it yourself. Europe is doing the first half in public and with real courage. The second half deserves the same attention, and it is still early enough to get it right.

If you work on one of these migrations, I would like to hear how you are solving this, whether or not Bor is part of the answer. The [community channels](/community/) are open, and I will be at [FOSDEM](/blog/2026-11-09-bor-and-kiwi-tcms-at-fosdem-2027/) and [CfgMgmtCamp](/blog/2026-11-02-bor-at-cfgmgmtcamp-2027/) in February.
