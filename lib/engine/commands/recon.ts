import { flag, hasFlag } from "../commandParser";
import { attackerIp, findHost, isReachable, line, looksLikeIp, nmapDate, pad, resolveTargets, seeded } from "../helpers";
import type { CommandSpec, Effect, Host, OutLine, Port, TargetState, LabDefinition } from "../types";

/* ------------------------------------------------------------------ */
/* nmap                                                                */
/* ------------------------------------------------------------------ */

function visiblePorts(host: Host, state: TargetState): Port[] {
  if (!state.defenses.includes("firewall") || host.role === "router") return host.ports;
  return host.ports.map((p) => ([80, 443].includes(p.port) ? p : { ...p, state: "filtered" as const }));
}

function parsePortSpec(spec: string | undefined): ((p: number) => boolean) | null {
  if (!spec || spec === "-") return null;
  const parts = spec.split(",").map((s) => s.trim());
  return (p) =>
    parts.some((part) => {
      const [a, b] = part.split("-").map(Number);
      return b ? p >= a && p <= b : p === a;
    });
}

export const nmap: CommandSpec = {
  name: "nmap",
  summary: "scanner réseau : hôtes actifs, ports, services, versions",
  usage: [
    "nmap <cible>                 scan des 1000 ports les plus courants",
    "nmap -sn 10.0.0.0/24         découverte d'hôtes (ping scan, sans ports)",
    "nmap -sV <cible>             détection des versions de services",
    "nmap -O <cible>              détection du système d'exploitation",
    "nmap -A <cible>              scan agressif (-sV -O -sC)",
    "nmap -p 22,80,3306 <cible>   ports précis",
    "nmap --script vuln <cible>   recherche de vulnérabilités connues",
  ],
  valueFlags: ["p", "top-ports", "script", "oN", "oX", "oA", "iL", "e", "min-rate"],
  example: "nmap -sV 10.0.0.5",
  run: ({ parsed, lab, state, origin }) => {
    if (!parsed.args.length) {
      return { lines: [line("Nmap 7.94SVN — usage : nmap [options] <cible>  (voir 'help nmap')", "warn")] };
    }
    const pingOnly = hasFlag(parsed, "sn", "sP");
    const versions = hasFlag(parsed, "sV", "A");
    const os = hasFlag(parsed, "O", "A");
    const scripts = flag(parsed, "script");
    const portFilter = parsePortSpec(flag(parsed, "p"));
    const effects: Effect[] = [];
    const out: OutLine[] = [line(`Starting Nmap 7.94SVN ( https://nmap.org ) at ${nmapDate()}`, "dim")];
    let up = 0;
    let total = 0;
    const isSweep = parsed.args.some((a) => a.includes("/") || /-\d+$/.test(a));
    const fromPivot = origin !== attackerIp(lab);

    for (const spec of parsed.args) {
      const hosts = resolveTargets(lab, spec);
      const cidr = spec.match(/\/(\d+)$/);
      total += cidr ? 2 ** (32 - Number(cidr[1])) : hosts.length || 1;
      if (!hosts.length) {
        if (!looksLikeIp(spec) && !cidr) {
          out.push(line(`Failed to resolve "${spec}".`, "err"));
        }
        continue;
      }
      for (const host of hosts) {
        if (!isReachable(lab, state, host, origin)) continue;
        up++;
        const r = seeded(host.ip);
        effects.push({ type: "reveal", ips: [host.ip] });
        out.push(line(""), line(`Nmap scan report for ${host.hostname} (${host.ip})`, "accent", 380));
        out.push(line(`Host is up (0.00${Math.floor(r() * 90 + 10)}s latency).`));
        if (host.mac) out.push(line(`MAC Address: ${host.mac}`, "dim"));
        if (pingOnly) continue;

        let ports = visiblePorts(host, state);
        if (portFilter) ports = ports.filter((p) => portFilter(p.port));
        const closed = 1000 - ports.length;
        if (ports.length === 0) {
          out.push(line(`All ${portFilter ? "scanned" : "1000 scanned"} ports on ${host.ip} are in ignored states.`, "dim"));
          continue;
        }
        out.push(line(`Not shown: ${closed} closed tcp ports (reset)`, "dim"));
        out.push(line(versions ? `${pad("PORT", 9)}${pad("STATE", 9)}${pad("SERVICE", 13)}VERSION` : `${pad("PORT", 9)}${pad("STATE", 9)}SERVICE`, "dim"));
        for (const p of ports) {
          const st = p.state ?? "open";
          const txt = `${pad(`${p.port}/${p.proto ?? "tcp"}`, 9)}${pad(st, 9)}${versions ? pad(p.service, 13) + (st === "open" ? p.version : "") : p.service}`;
          out.push(line(txt, st === "open" ? "ok" : "warn", 90));
          if (st === "open") {
            effects.push({ type: "discover", keys: [`port:${host.ip}:${p.port}`] }, { type: "flag", id: `port:${host.ip}:${p.port}` });
            if (scripts && /vuln/.test(scripts) && p.vuln) {
              out.push(line(`| ${p.vuln.id}:`, "err"), line(`|   VULNERABLE: ${p.vuln.title}`, "err"), line(`|_  État : VULNERABLE (exploitable)`, "err"));
              effects.push({ type: "discover", keys: [`vuln:${host.ip}:${p.port}`] }, { type: "flag", id: `vuln:${host.ip}:${p.port}` });
            }
          }
        }
        if (os) {
          out.push(line(`OS details: ${host.os}`, "accent"));
          effects.push({ type: "flag", id: "recon:os" }, { type: "discover", keys: [`os:${host.ip}`] });
        }
        effects.push({ type: "flag", id: "recon:ports" }, { type: "discover", keys: [`scanned:${host.ip}`] });
        if (versions) effects.push({ type: "flag", id: "recon:versions" }, { type: "discover", keys: [`versions:${host.ip}`] });
        if (state.defenses.includes("firewall") && host.ports.some((p) => ![80, 443].includes(p.port))) {
          effects.push({ type: "flag", id: "defended" });
        }
      }
    }

    if (up >= 2 || (isSweep && up >= 1)) effects.push({ type: "flag", id: "recon:sweep" });
    if (fromPivot && up >= 1 && isSweep) effects.push({ type: "flag", id: "pivot:sweep" });
    if (fromPivot && isSweep && up === 0 && state.defenses.includes("segmentation")) effects.push({ type: "flag", id: "defended" });

    const secs = (1.2 + up * 0.9 + (versions ? 4 : 0)).toFixed(2);
    out.push(line(""), line(`Nmap done: ${total} IP address${total > 1 ? "es" : ""} (${up} host${up > 1 ? "s" : ""} up) scanned in ${secs} seconds`, "dim", 300));
    if (up === 0) out.push(line("Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn", "warn"));
    return { lines: out, effects };
  },
};

/* ------------------------------------------------------------------ */
/* ping                                                                */
/* ------------------------------------------------------------------ */

export const ping: CommandSpec = {
  name: "ping",
  summary: "teste si un hôte répond (ICMP echo)",
  usage: ["ping <hôte>", "ping -c 4 <hôte>"],
  valueFlags: ["c", "i", "W"],
  example: "ping -c 4 10.0.0.5",
  run: ({ parsed, lab, state, origin }) => {
    const target = parsed.args[0];
    if (!target) return { lines: [line("ping: usage error: Destination address required", "err")] };
    const count = Math.min(10, Number(flag(parsed, "c") ?? 4) || 4);
    const host = findHost(lab, target);
    if (!host || !isReachable(lab, state, host, origin)) {
      return {
        lines: [
          line(`PING ${target} 56(84) bytes of data.`),
          ...Array.from({ length: count }, (_, i) => line(`From ${origin} icmp_seq=${i + 1} Destination Host Unreachable`, "err", 600)),
          line(""),
          line(`--- ${target} ping statistics ---`, "dim"),
          line(`${count} packets transmitted, 0 received, +${count} errors, 100% packet loss`, "err"),
        ],
      };
    }
    const r = seeded(host.ip + count);
    const saturated = state.status === "down" && host.role === "web";
    const slow = state.status === "degraded" && host.role === "web";
    const out: OutLine[] = [line(`PING ${host.hostname} (${host.ip}) 56(84) bytes of data.`)];
    let received = 0;
    for (let i = 1; i <= count; i++) {
      if (saturated && r() < 0.7) {
        out.push(line(`Request timeout for icmp_seq ${i}`, "err", 700));
        continue;
      }
      received++;
      const ms = (slow || saturated ? 400 + r() * 900 : 0.4 + r() * 1.8).toFixed(slow || saturated ? 0 : 3);
      out.push(line(`64 bytes from ${host.ip}: icmp_seq=${i} ttl=64 time=${ms} ms`, slow || saturated ? "warn" : "out", 450));
    }
    const loss = Math.round(((count - received) / count) * 100);
    out.push(line(""), line(`--- ${host.hostname} ping statistics ---`, "dim"));
    out.push(line(`${count} packets transmitted, ${received} received, ${loss}% packet loss`, loss ? "warn" : "ok"));
    return { lines: out, effects: [{ type: "flag", id: `ping:${host.ip}` }, { type: "reveal", ips: [host.ip] }] };
  },
};

/* ------------------------------------------------------------------ */
/* dig / whois / traceroute                                            */
/* ------------------------------------------------------------------ */

export const dig: CommandSpec = {
  name: "dig",
  aliases: ["nslookup", "host"],
  summary: "interroge le DNS (A, MX, NS, TXT, transfert de zone AXFR)",
  usage: ["dig <domaine>", "dig <type> <domaine>", "dig axfr <domaine> @<serveur-dns>"],
  example: "dig axfr corp.lab @ns1.corp.lab",
  run: ({ parsed, lab, state }) => {
    const dns = lab.dns;
    const args = parsed.args.filter((a) => !a.startsWith("@") && !a.startsWith("+"));
    const types = ["a", "mx", "ns", "txt", "axfr", "any", "cname", "soa"];
    const type = (args.find((a) => types.includes(a.toLowerCase())) ?? "a").toUpperCase();
    const name = args.find((a) => !types.includes(a.toLowerCase()));
    const server = parsed.args.find((a) => a.startsWith("@"))?.slice(1);
    if (!name) return { lines: [line("usage : dig [type] <domaine> [@serveur]", "warn")] };
    const header: OutLine[] = [
      line(`; <<>> DiG 9.18.24 <<>> ${parsed.tokens.join(" ")}`, "dim"),
      line(";; global options: +cmd", "dim"),
    ];
    if (!dns || !name.endsWith(dns.domain)) {
      return { lines: [...header, line(";; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN", "err")] };
    }
    if (type === "AXFR") {
      if (!dns.axfr || state.defenses.includes("axfr-restrict")) {
        return {
          lines: [...header, line(`; Transfer failed.`, "err"), line(`;; serveur ${server ?? "ns1." + dns.domain} : transfert refusé (allow-transfer)`, "dim")],
          effects: state.defenses.includes("axfr-restrict") ? [{ type: "flag", id: "defended" }] : [],
        };
      }
      const recs = dns.records.map((r) => line(`${pad(r.name + ".", 28)}${pad("3600", 7)}IN  ${pad(r.type, 6)}${r.value}`, "ok", 60));
      const ips = dns.records.filter((r) => r.type === "A").map((r) => r.value);
      return {
        lines: [...header, line(""), ...recs, line(""), line(`;; XFR size: ${recs.length} records (messages 1, bytes ${recs.length * 52})`, "dim")],
        effects: [{ type: "flag", id: "recon:axfr" }, { type: "reveal", ips }, { type: "discover", keys: ["dns:axfr"] }],
      };
    }
    const match = dns.records.filter((r) => r.name === name && (type === "ANY" || r.type === type));
    return {
      lines: [
        ...header,
        line(`;; ->>HEADER<<- opcode: QUERY, status: NOERROR, ANSWER: ${match.length}`, "dim"),
        line(""),
        line(";; ANSWER SECTION:", "dim"),
        ...match.map((r) => line(`${pad(r.name + ".", 28)}${pad("3600", 7)}IN  ${pad(r.type, 6)}${r.value}`, "ok")),
        line(""),
        line(`;; SERVER: ${server ?? "10.0.0.2"}#53(udp)`, "dim"),
      ],
      effects: [{ type: "flag", id: "recon:dns" }],
    };
  },
};

export const whois: CommandSpec = {
  name: "whois",
  summary: "informations publiques d'enregistrement d'un domaine",
  usage: ["whois <domaine>"],
  example: "whois corp.lab",
  run: ({ parsed, lab }) => {
    const d = parsed.args[0];
    if (!d) return { lines: [line("usage : whois <domaine>", "warn")] };
    if (!lab.whois || !lab.dns || !d.endsWith(lab.dns.domain)) return { lines: [line(`No match for "${d.toUpperCase()}".`, "err")] };
    return { lines: lab.whois.map((l, i) => line(l, i === 0 ? "accent" : "out", 40)), effects: [{ type: "flag", id: "recon:whois" }] };
  },
};

export const traceroute: CommandSpec = {
  name: "traceroute",
  aliases: ["tracert"],
  summary: "affiche le chemin réseau jusqu'à un hôte",
  usage: ["traceroute <hôte>"],
  run: ({ parsed, lab, state, origin }) => {
    const host = findHost(lab, parsed.args[0]);
    if (!host) return { lines: [line(`traceroute: unknown host ${parsed.args[0] ?? ""}`, "err")] };
    const routers = (lab.network?.hosts ?? []).filter((h) => h.role === "router" || h.role === "firewall");
    const hops = [...routers.filter((r) => r.ip !== host.ip), host];
    const r = seeded(host.ip);
    const reachable = isReachable(lab, state, host, origin);
    const out: OutLine[] = [line(`traceroute to ${host.hostname} (${host.ip}), 30 hops max, 60 byte packets`)];
    hops.forEach((h, i) => {
      if (!reachable && h === host) out.push(line(` ${i + 1}  * * *`, "warn", 500));
      else out.push(line(` ${i + 1}  ${h.hostname} (${h.ip})  ${(r() * 2 + i).toFixed(3)} ms  ${(r() * 2 + i).toFixed(3)} ms`, "out", 400));
    });
    return { lines: out, effects: [{ type: "flag", id: `trace:${host.ip}` }] };
  },
};

/* ------------------------------------------------------------------ */
/* netcat                                                              */
/* ------------------------------------------------------------------ */

export const nc: CommandSpec = {
  name: "nc",
  aliases: ["netcat", "ncat"],
  summary: "netcat : écouter un port (-lvnp) ou lire la bannière d'un service",
  usage: ["nc -lvnp <port>           écoute sur un port (listener)", "nc -v <hôte> <port>       se connecte et lit la bannière", "nc -zv <hôte> <p1-p2>     teste une plage de ports"],
  valueFlags: ["p", "w"],
  example: "nc -lvnp 8000",
  run: ({ parsed, lab, state, origin }) => {
    const listen = Object.keys(parsed.flags).some((f) => f.includes("l"));
    if (listen) {
      const port = flag(parsed, "p", "lvnp", "lnvp", "nlvp") ?? parsed.args[0];
      const portNum = Number(port);
      if (!portNum) return { lines: [line("usage : nc -lvnp <port>", "warn")] };
      const listeners = Array.from(new Set([...((state.data.listeners as number[]) ?? []), portNum]));
      return {
        lines: [line(`listening on [any] ${portNum} ...`, "ok"), line("(le listener tourne en arrière-plan — continuez dans le terminal)", "dim")],
        effects: [{ type: "data", patch: { listeners } }, { type: "flag", id: "listener" }],
      };
    }
    const [target, portArg] = parsed.args;
    const host = findHost(lab, target);
    if (!host || !portArg) return { lines: [line("usage : nc -v <hôte> <port>", "warn")] };
    if (!isReachable(lab, state, host, origin)) return { lines: [line(`nc: connect to ${target} port ${portArg} (tcp) timed out`, "err", 900)] };
    const [a, b] = portArg.split("-").map(Number);
    const ports = host.ports.filter((p) => (b ? p.port >= a && p.port <= b : p.port === a));
    if (!ports.length) return { lines: [line(`nc: connect to ${host.ip} port ${portArg} (tcp) failed: Connection refused`, "err")] };
    if (hasFlag(parsed, "z", "zv", "vz")) {
      return { lines: ports.map((p) => line(`Connection to ${host.ip} ${p.port} port [tcp/${p.service}] succeeded!`, "ok", 120)) };
    }
    const p = ports[0];
    return {
      lines: [
        line(`Connection to ${host.ip} ${p.port} port [tcp/${p.service}] succeeded!`, "ok"),
        line(p.banner ?? `${p.version}`, "accent", 300),
        line("^C (connexion fermée)", "dim", 400),
      ],
      effects: [{ type: "flag", id: `banner:${host.ip}:${p.port}` }, { type: "discover", keys: [`port:${host.ip}:${p.port}`] }],
    };
  },
};

export function reachableHosts(lab: LabDefinition, state: TargetState, origin: string): Host[] {
  return (lab.network?.hosts ?? []).filter((h) => isReachable(lab, state, h, origin));
}

export const RECON: CommandSpec[] = [nmap, ping, dig, whois, traceroute, nc];
