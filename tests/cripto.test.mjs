import { test } from "node:test";
import assert from "node:assert/strict";
process.env.SEGREDO_IMPRESSAO = "x".repeat(40);
const c = await import("../lib/cripto.js");

test("normaliza variações do mesmo e-mail", () => {
  const a = c.normalizarEmail(" Joao.Silva+teste@Empresa.com.br ");
  const b = c.normalizarEmail("joaosilva@empresa.com.br");
  assert.equal(a.email, b.email);
  assert.equal(a.dominio, "empresa.com.br");
});

test("rejeita e-mail inválido", () => {
  assert.equal(c.normalizarEmail("sem-arroba"), null);
});

test("impressão digital não contém o e-mail e muda por organização", () => {
  const i1 = c.impressaoDigital("org1", "joao@empresa.com.br");
  const i2 = c.impressaoDigital("org2", "joao@empresa.com.br");
  assert.ok(!i1.includes("joao"));
  assert.notEqual(i1, i2);
});

test("resumo da chave ignora traços e caixa", () => {
  assert.equal(c.resumo("lua-pedra-rio-42"), c.resumo("LUAPEDRARIO42"));
});

test("código e chave têm o formato esperado", () => {
  assert.match(c.novoCodigo(), /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.match(c.novaChave(), /^[A-Z]+-[A-Z]+-[A-Z]+-\d{2}$/);
});
