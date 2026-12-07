---
title: "Harvest now, decrypt later: Bor v0.11.0 goes post-quantum"
author: "Blagovest Petrov"
author_url: "https://vute.tech"
date: 2026-12-08T00:30:00+02:00
tags: ["release", "security", "post-quantum", "ml-kem", "ml-dsa", "cnsa", "ssh", "crypto-policies"]
images: ["/images/social/post-quantum-v0110.png"]
---

On 2 December the NSA published a cybersecurity advisory with an unusually blunt title: [Immediate Actions to Push Toward Post-Quantum](https://media.defense.gov/2026/Dec/01/2004039413/-1/-1/0/CSA_Immediate_Actions_Push_Toward_PQC.PDF). The upcoming Bor v0.11.0 is our answer to it. Every connection between an agent and the server moves to **post-quantum key exchange**, the internal CA can issue **ML-DSA-87 certificates**, agents report a **cryptography inventory** of each desktop, and two new policy types, **System crypto policy** and **SSH server**, turn the findings of that inventory into something you can fix from the console. A third one, **Network**, is on its way.

This post explains what changes, why it matters for a desktop policy manager of all things, and how the algorithms behind the new names actually work.

## Six actions and a deadline of "now"

The advisory is addressed to the owners and vendors of US National Security Systems, but it is written to be shared, and its to-do list reads like a plan for anybody who runs infrastructure:

1. Inventory where cryptography is used.
2. Move TLS services to TLS 1.3 with approved cryptographic profiles.
3. Stand up post-quantum certificate authorities and roots of trust.
4. Replace or reconfigure certificates, PKI and code signing.
5. Update software and firmware to enable post-quantum algorithms.
6. Triage the systems that cannot be upgraded, and detect the weak cryptography that remains.

Two things make it different from the guidance of the last few years. The first is the tone: the [press release](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/) speaks of recently disclosed discoveries "that impact the security of some cryptographic systems currently in use", next to the known concern about quantum computers. The agencies add that this is not an immediate and widespread threat, and no algorithm is named as broken. But the deadline has stopped being a year on a roadmap. It is "now".

The second is the inventory step. It asks you to look in particular for algorithms that are in neither CNSA 2.0 nor CNSA 1.0, and the examples include DSA, deprecated Diffie-Hellman groups, EdDSA and "elliptic curves other than P-384 or P-521 for ECDH or ECDSA". Read that list again with a Linux desktop in mind: X25519 is the default key exchange of nearly every TLS and SSH connection, Ed25519 is the SSH key type everybody was told to move to, and P-256 signs most of the certificates on the Internet. None of them is on the approved side.

The two suites, for reference:

| | CNSA 1.0 (interim) | CNSA 2.0 (target) |
|---|---|---|
| Key establishment | ECDH P-384, DH or RSA 3072+ | ML-KEM-1024 |
| Signatures | ECDSA P-384, RSA 3072+ | ML-DSA-87 (LMS or XMSS for firmware and software signing) |
| Hashing | SHA-384 | SHA-384, SHA-512 |
| Symmetric | AES-256 | AES-256 |

## A recovery key outlives the session that carried it

A quantum computer large enough to run Shor's algorithm does not exist today. That does not help much, because the attack on key exchange does not need one today. An adversary records encrypted traffic now and decrypts it when the machine exists: harvest now, decrypt later. What matters is not when the quantum computer arrives but how long your data has to stay secret.

Look at what travels between a Bor agent and its server. Policies carry Wi-Fi passphrases and proxy credentials. Since v0.10.0 the agent escrows **LUKS recovery keys** on the server, and a recovery key stays valid for as long as the disk exists. A recorded TLS session from 2026 that contains one is still worth breaking in 2036. That is exactly the kind of data the harvest-now attack is for, and before this release the agent offered only classical key exchange.

Authentication is the other half. A forged signature cannot be applied to the past, so certificates are less urgent than key exchange, but the stakes are higher here than in most software: the policy channel can install packages, write polkit rules and change the SSH server of every machine in the fleet. Whoever can impersonate the server owns the desktops.

## Small errors, hard lattices: ML-KEM

ECDH and RSA rest on problems (discrete logarithms, factoring) that Shor's algorithm solves in polynomial time. **ML-KEM** (FIPS 203, known as Kyber before standardisation) rests on a different one: Module Learning With Errors.

The idea fits in one line. Take a public matrix **A** of polynomials, a secret vector **s** with small coefficients and an error vector **e** that is small too, and publish

```
t = A*s + e    (coefficients mod q = 3329, polynomials of degree 256)
```

Without **e** this is linear algebra and Gaussian elimination recovers **s** at once. With the small error added, recovering **s** becomes a problem about finding short vectors in a high-dimensional lattice, and no classical or quantum algorithm is known that does it efficiently. The parameter sets differ in the size of the matrix: 3x3 for ML-KEM-768, 4x4 for ML-KEM-1024, the size CNSA 2.0 requires.

ML-KEM is a key *encapsulation* mechanism, not a Diffie-Hellman exchange. The client sends an encapsulation key; the server uses it to produce a ciphertext and a 32-byte shared secret; the client decapsulates the ciphertext to the same secret. A re-encryption check during decapsulation (the Fujisaki-Okamoto transform) makes it safe against chosen-ciphertext attacks.

Lattice cryptography has had 25 years of analysis, elliptic curves almost 40, and nobody wants to bet everything on the younger one. So TLS 1.3 runs both and feeds the *concatenation* of the two shared secrets into its key schedule. An attacker has to break ECDH **and** ML-KEM to recover the session keys. This is what the hybrid groups of RFC 10024 are, and the advisory points to that RFC for exactly this case.

Bor v0.11.0 uses them like this:

| Connection | Key exchange | Fallback |
|---|---|---|
| Agent to server (enrollment, policy stream, certificate renewal) | SecP384r1MLKEM1024: ECDH P-384 + ML-KEM-1024 | ECDH P-384, for TLS-terminating proxies without ML-KEM |
| Browser to web UI | X25519MLKEM768, the hybrid current browsers implement | ECDH P-384 |

X25519 and P-256 on their own are no longer accepted on either port. The price of the hybrid is size, not time:

| Group | Client key share | Server key share |
|---|---|---|
| X25519 | 32 bytes | 32 bytes |
| ECDH P-384 | 97 bytes | 97 bytes |
| X25519MLKEM768 | 1216 bytes | 1120 bytes |
| SecP384r1MLKEM1024 | 1665 bytes | 1665 bytes |

About 3 KB more per handshake, on a connection that an agent opens once and keeps for hours. ML-KEM itself is faster than the P-384 arithmetic next to it.

A small confession belongs here. Go's TLS stack has offered a post-quantum hybrid by default for a while, and Bor did not use it: a carefully hardened, explicit list of curves in our TLS configuration replaced the defaults, hybrid included. Hardening that pins yesterday's best choice is how a product ends up behind its own libraries. Go already had the algorithm, so most of the work in this release went into answering which connection negotiates what.

Once every agent runs v0.11.0, the new `security.crypto_strict` setting closes the door: hybrids only on both ports, TLS 1.3 only on the web port, and certificate requests accepted only with ECDSA P-384 or P-521 or RSA 3072+ keys. A new metric counts what browsers and API clients actually negotiate, so you know when it is safe to switch.

## ML-DSA-87: sign, check, sometimes start over

The signature side of CNSA 2.0 is **ML-DSA** (FIPS 204, formerly Dilithium). It is built on the same family of lattice problems, with a different construction: a Fiat-Shamir signature "with aborts". The signer commits to a random masking vector, derives a challenge from the hash of the commitment and the message, and computes a response that mixes the mask with the secret key. If the response would leak anything about the key (if it falls outside a safe range) the signer throws it away and tries again with a new mask. A signature takes a few such rounds on average, and what comes out is statistically independent of the key.

Again the cost is size:

| | ECDSA P-384 | ML-DSA-87 |
|---|---|---|
| Public key | 97 bytes | 2592 bytes |
| Signature | about 104 bytes | 4627 bytes |

A certificate chain with ML-DSA-87 keys and signatures weighs around 15 KB instead of 1.5 KB. For a web site that serves millions of short connections this is a real problem, which is one reason browsers do not accept such certificates yet. For an agent that holds one long-lived gRPC stream it is noise.

So Bor takes the step the advisory calls "stand up PQC certificate authorities". With `ca.post_quantum` turned on, the server runs a second CA with an ML-DSA-87 key next to the classical one, and agents move over on their own:

1. the new CA certificate is added to the set every agent trusts, through the trust sync that CA rotation already uses;
2. at its next heartbeat an upgraded agent is asked to renew with a fresh ML-DSA-87 key, and the post-quantum CA signs it;
3. from then on, the policy port presents that agent an ML-DSA-87 server certificate, and the agent authenticates with its own.

Browsers, the web UI and older agents stay on the classical CA, and turning the setting off moves everybody back to ECDSA P-384. Nothing has to be re-enrolled in either direction.

The classical side moves up to CNSA 1.0 at the same time: server and agent keys are ECDSA P-384 (an existing P-256 server certificate is regenerated at startup, agent keys change at their next renewal), RSA authorities sign with SHA-384, and web sessions are signed with HMAC-SHA384.

## Three loose ends

Three things, stated plainly:

- **The FIPS module.** ML-DSA needs Go 1.27 and the Go FIPS 140-3 module v1.26.0, which is still in the validation process. The algorithms are the approved ones; the module certificate is missing. Where a certified module is mandatory, Bor builds with the certified v1.0.0 module and everything except post-quantum certificates works the same.
- **AES-128 in TLS 1.3.** Go prefers AES-128-GCM among the TLS 1.3 suites and does not let a server change that. A 128-bit key is not meaningfully weakened by quantum computers, but CNSA 2.0 asks for AES-256, so this is a deviation to record if you report against it.
- **Package signatures.** The Bor repositories stay signed with RSA-4096. RPM, APT and APK cannot verify post-quantum signatures yet; the key will be replaced when they can.

## Counting the cryptography on a desktop

Securing Bor's own connections is the small part. The desktops are full of cryptography that Bor does not own, and step one of the advisory is to find it.

From v0.11.0 the agent reports the cryptography configured on each node, and the server classifies every item as **post-quantum**, **CNSA 1.0**, **quantum-vulnerable** or **legacy**. The inventory covers the system crypto policy, TLS libraries and their key exchange groups, the SSH server and the types of user keys, package signing keys, LUKS ciphers, VPN and Wi-Fi configuration, Secure Boot certificates, Kerberos encryption types, the installed browsers and the agent's own connection. Only algorithms are reported: no key material, no secrets, no user names.

The result is a **Cryptography** section in the details of every node. Bor Enterprise adds a fleet-wide **Quantum Readiness** page on top, with the nodes behind each finding, exports as CSV, JSON and CycloneDX, a signed CNSA 2.0 readiness report and a remediation plan that exports as a plan of action and milestones.

## From finding to policy

An inventory that only produces a list of problems is a source of guilt. Each finding therefore names the policy type that deals with it, and two of those types are new.

### System crypto policy

Fedora, RHEL and its rebuilds and openSUSE have one switch that OpenSSL, GnuTLS, NSS, OpenSSH and Libreswan all follow: [crypto-policies](https://gitlab.com/redhat-crypto/fedora-crypto-policies). The new type sets its profile and subpolicies across the fleet, for example to turn post-quantum key exchange on in every library at once, or to make sure no workstation quietly runs on `LEGACY`.

The detail that makes it usable on a mixed fleet is **subpolicies where available**. Some releases need the `PQ` subpolicy to turn post-quantum key exchange on; newer ones build it into every profile and ship `NO-PQ` to turn it off. One policy with `PQ` marked "where available" is correct on both. The agent restores the previous policy when the Bor policy is removed, sets it again when somebody changes it by hand, and leaves nodes in FIPS mode alone.

![The System crypto policy editor - the DEFAULT profile with the NO-SHA1 subpolicy, and PQ listed under subpolicies where available](/images/screenshots/policy-editor-crypto-policy-v0110.webp)

### SSH server

The SSH server type manages `sshd` on any distribution:

- **authentication and access**: root login, password, public key and Kerberos logins, required combinations such as a key plus a one-time code, and the groups allowed to log in;
- **certificates and keys**: trusted user certificate authorities, revoked keys, and opt-in replacement of weak host keys;
- **sessions**: forwarding, idle probing, the banner and the log level;
- **algorithms**: key exchange, ciphers, MACs, signature algorithms and the smallest RSA key accepted.

The algorithm lists are where the post-quantum work happens: a policy can put a hybrid key exchange such as `mlkem768x25519-sha256` first and drop the classical-only ones. An OpenSSH release that does not know a name skips it, so one policy fits several releases. Policies merge per setting by binding priority, so a baseline combines with per-group overrides.

![The SSH server policy editor - key exchange algorithms with the post-quantum hybrids first, followed by the cipher and MAC lists](/images/screenshots/policy-editor-ssh-server-v0110.webp)

Managing sshd remotely is a good way to lock yourself out, so the agent checks the configuration with `sshd -t` before it reloads the server and takes its file back if sshd refuses it. A policy cannot leave a node with an SSH server that does not start.

### Firefox

The Firefox type gains **Post-Quantum Key Agreement Enabled**, which locks the hybrid on, and **CNSA 2.0 Key Agreement Enabled**, which adds ML-KEM-1024 on Firefox 154 and later. The inventory reports a browser whose policy turns the hybrid off, and one too old to offer it.

### Network, next

The inventory already reads the Wi-Fi and wired profiles of a node. The **Network** policy type, in development now, writes them: NetworkManager profiles for WPA3-Enterprise Wi-Fi (including the 192-bit mode) and for 802.1X on wired ports, with the CA certificates that validate the authentication server. Passphrases are encrypted on the server with the key that protects escrowed recovery keys, and a change that would cut a node off from the server is rolled back. It will get a post of its own.

## Server first, strict mode last

The advisory puts the quick wins with the broadest reach first, and the same order works for a Bor fleet:

1. Upgrade the server, then the agents. Agent traffic is post-quantum from that moment; old agents keep connecting over P-384.
2. Open the Cryptography section of a few nodes and see what the inventory found.
3. Bind a System crypto policy and an SSH server policy to a test group, then widen.
4. When every agent is upgraded, turn on `ca.post_quantum`, and then `security.crypto_strict`.

Nobody knows when recorded traffic becomes readable. What we do know is that everything sent under classical key exchange until then stays exposed, and that the fix is, for once, mostly a matter of configuration. The details are in the documentation of the upcoming release: [TLS and post-quantum configuration](https://docs.getbor.dev/dev/configuration/tls/), [Quantum readiness](https://docs.getbor.dev/dev/user-guide/cryptography/), [System crypto policy](https://docs.getbor.dev/dev/policy-types/crypto-policy/) and [SSH server](https://docs.getbor.dev/dev/policy-types/ssh-server/). Packages will be on the [Download](/download/) page with the release.
