import { describe, expect, it } from "vitest";
import { parseCommand, tokenize } from "./commandParser";

describe("tokenize", () => {
  it("découpe sur les espaces", () => {
    expect(tokenize("nmap -sV 10.0.0.5")).toEqual(["nmap", "-sV", "10.0.0.5"]);
  });

  it("respecte les guillemets doubles", () => {
    expect(tokenize('curl -d "a=1 b=2" http://x')).toEqual(["curl", "-d", "a=1 b=2", "http://x"]);
  });

  it("respecte les guillemets simples", () => {
    expect(tokenize("echo 'hello world'")).toEqual(["echo", "hello world"]);
  });

  it("conserve une apostrophe isolée au milieu d'un mot", () => {
    // tolérance pédagogique : admin'-- reste tel quel (pas de fermeture)
    expect(tokenize("x admin'--")).toEqual(["x", "admin'--"]);
  });

  it("gère l'échappement par antislash", () => {
    expect(tokenize("a b\\ c")).toEqual(["a", "b c"]);
  });
});

describe("parseCommand", () => {
  it("sépare commande, args et flags booléens", () => {
    const p = parseCommand("nmap -sV -O 10.0.0.5");
    expect(p.cmd).toBe("nmap");
    expect(p.args).toEqual(["10.0.0.5"]);
    expect(p.flags.sV).toBe(true);
    expect(p.flags.O).toBe(true);
  });

  it("consomme la valeur des flags déclarés", () => {
    const p = parseCommand("ddos --target 10.0.0.5 --rps 50000", ["target", "rps"]);
    expect(p.flags.target).toBe("10.0.0.5");
    expect(p.flags.rps).toBe("50000");
    expect(p.args).toEqual([]);
  });

  it("accepte la forme --flag=valeur", () => {
    const p = parseCommand("nmap --script=vuln 10.0.0.5");
    expect(p.flags.script).toBe("vuln");
  });

  it("ignore le préfixe sudo", () => {
    const p = parseCommand("sudo nmap 10.0.0.5");
    expect(p.cmd).toBe("nmap");
  });

  it("détecte une redirection", () => {
    const p = parseCommand("echo abc > fichier.txt");
    expect(p.redirect).toBe("fichier.txt");
    expect(p.tokens).toEqual(["abc"]);
  });

  it("ne confond pas un nombre négatif avec un flag", () => {
    const p = parseCommand("ping -c 4 10.0.0.5", ["c"]);
    expect(p.flags.c).toBe("4");
    expect(p.args).toEqual(["10.0.0.5"]);
  });
});
