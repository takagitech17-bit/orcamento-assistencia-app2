"use client";

import React, { useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
const CHAVE_APP = "assistencia_app_v1";

type Tone = "slate" | "green" | "yellow" | "red" | "blue";

type Item = {
  descricao: string;
  quantidade: number;
  valorUnitario: number;
};

type Formulario = {
  cliente: string;
  telefone: string;
  cpf: string;
  aparelho: string;
  imei: string;
  statusImei: string;
  validade: string;
  observacoes: string;
  desconto: number;
  itens: Item[];
};

type Usuario = {
  nome: string;
  email: string;
};

type Orcamento = {
  id: string;
  criadoEm: string;
  status: string;
  cliente: string;
  telefone: string;
  cpf: string;
  aparelho: string;
  imei: string;
  statusImei: string;
  validade: string;
  observacoes: string;
  desconto: number;
  subtotal: number;
  total: number;
  itens: Item[];
  osId?: string;
};

type OrdemServico = {
  id: string;
  orcamentoId: string;
  cliente: string;
  aparelho: string;
  imei: string;
  tecnico: string;
  entrada: string;
  status: string;
  valor: number;
  defeito: string;
  itens: Item[];
};

const limparNumero = (valor: string): string => valor.replace(/\D/g, "");

const formatarCPF = (valor: string): string => {
  const numeros = limparNumero(valor).slice(0, 11);
  if (!numeros) return "";

  let formatado = numeros;
  if (numeros.length > 3) {
    formatado = `${numeros.slice(0, 3)}.${numeros.slice(3)}`;
  }
  if (numeros.length > 6) {
    formatado = `${formatado.slice(0, 7)}.${formatado.slice(7)}`;
  }
  if (numeros.length > 9) {
    formatado = `${formatado.slice(0, 11)}-${formatado.slice(11)}`;
  }
  return formatado;
};

const validarCPF = (cpf: string): boolean => {
  const numeros = limparNumero(cpf);
  if (numeros.length !== 11 || /^(\d)\1+$/.test(numeros)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i += 1) {
    soma += Number(numeros[i]) * (10 - i);
  }

  let resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== Number(numeros[9])) return false;

  soma = 0;
  for (let i = 0; i < 10; i += 1) {
    soma += Number(numeros[i]) * (11 - i);
  }

  resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  return resto === Number(numeros[10]);
};

const validarIMEI = (imei: string): boolean => {
  const numeros = limparNumero(imei);
  if (numeros.length !== 15) return false;

  let soma = 0;
  for (let i = 0; i < 15; i += 1) {
    let digito = Number(numeros[i]);
    if (i % 2 === 1) {
      digito *= 2;
      if (digito > 9) digito -= 9;
    }
    soma += digito;
  }

  return soma % 10 === 0;
};

const moeda = (v: number): string =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number.isFinite(v) ? v : 0);

const novoItem = (): Item => ({
  descricao: "",
  quantidade: 1,
  valorUnitario: 0,
});

const dadosIniciaisFormulario = (): Formulario => ({
  cliente: "",
  telefone: "",
  cpf: "",
  aparelho: "",
  imei: "",
  statusImei: "Não verificado",
  validade: "7 dias",
  observacoes: "",
  desconto: 0,
  itens: [novoItem()],
});

const gerarCodigo = (prefixo: string): string =>
  `${prefixo}-${Date.now().toString().slice(-6)}`;

const Badge = ({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: Tone;
}) => {
  const mapa: Record<Tone, string> = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-emerald-100 text-emerald-700",
    yellow: "bg-amber-100 text-amber-700",
    red: "bg-red-100 text-red-700",
    blue: "bg-blue-100 text-blue-700",
  };

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${mapa[tone]}`}>
      {children}
    </span>
  );
};

const CardResumo = ({
  titulo,
  valor,
  detalhe,
}: {
  titulo: string;
  valor: string;
  detalhe: string;
}) => (
  <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
    <p className="text-sm text-slate-500">{titulo}</p>
    <h3 className="mt-2 text-2xl font-bold text-slate-900">{valor}</h3>
    <p className="mt-1 text-sm text-slate-400">{detalhe}</p>
  </div>
);

export default function Home() {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [aba, setAba] = useState("dashboard");
  const [emailLogin, setEmailLogin] = useState("admin@loja.com");
  const [senhaLogin, setSenhaLogin] = useState("123456");
  const [mensagemLogin, setMensagemLogin] = useState("");
  const [formulario, setFormulario] = useState<Formulario>(dadosIniciaisFormulario());
  const [orcamentos, setOrcamentos] = useState<Orcamento[]>([]);
  const [ordensServico, setOrdensServico] = useState<OrdemServico[]>([]);
  const [mensagemSistema, setMensagemSistema] = useState("");
  const [supabaseUrl, setSupabaseUrl] = useState("");
  const [supabaseKey, setSupabaseKey] = useState("");
  const [nomeEmpresa, setNomeEmpresa] = useState("Takagi Tech");
  useEffect(() => {
    const carregarUsuario = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
  
      if (user) {
        setUsuario({
          nome: user.email || "Administrador",
          email: user.email || "",
        });
      }
    };
  
    carregarUsuario();
  }, []);
  useEffect(() => {
    const salvo = window.localStorage.getItem(CHAVE_APP);
    if (!salvo) return;

    try {
      const dados = JSON.parse(salvo) as {
        usuario?: Usuario;
        orcamentos?: Orcamento[];
        ordensServico?: OrdemServico[];
      };

      if (dados.usuario) setUsuario(dados.usuario);
      if (Array.isArray(dados.orcamentos)) setOrcamentos(dados.orcamentos);
      if (Array.isArray(dados.ordensServico)) setOrdensServico(dados.ordensServico);
    } catch (error) {
      console.error("Erro ao ler dados salvos", error);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(
      CHAVE_APP,
      JSON.stringify({ usuario, orcamentos, ordensServico })
    );
  }, [usuario, orcamentos, ordensServico]);

  const cpfValido = useMemo(
    () => (formulario.cpf ? validarCPF(formulario.cpf) : null),
    [formulario.cpf]
  );

  const imeiValido = useMemo(
    () => (formulario.imei ? validarIMEI(formulario.imei) : null),
    [formulario.imei]
  );

  const subtotal = useMemo(
    () =>
      formulario.itens.reduce(
        (acc, item) => acc + item.quantidade * item.valorUnitario,
        0
      ),
    [formulario.itens]
  );

  const total = Math.max(0, subtotal - Number(formulario.desconto || 0));

  const atualizarCampo = <K extends keyof Formulario>(
    campo: K,
    valor: Formulario[K]
  ) => {
    setFormulario((anterior) => ({ ...anterior, [campo]: valor }));
  };

  const atualizarItem = (
    index: number,
    campo: keyof Item,
    valor: string | number
  ) => {
    setFormulario((anterior) => {
      const copia = [...anterior.itens];
      copia[index] = {
        ...copia[index],
        [campo]: campo === "descricao" ? valor : Number(valor),
      } as Item;

      return { ...anterior, itens: copia };
    });
  };

  const adicionarItem = () => {
    setFormulario((anterior) => ({
      ...anterior,
      itens: [...anterior.itens, novoItem()],
    }));
  };

  const removerItem = (index: number) => {
    setFormulario((anterior) => {
      if (anterior.itens.length === 1) return anterior;
      return {
        ...anterior,
        itens: anterior.itens.filter((_, i) => i !== index),
      };
    });
  };

  const limparFormulario = () => setFormulario(dadosIniciaisFormulario());

  const verificarImei = () => {
    if (!formulario.imei) {
      atualizarCampo("statusImei", "Digite um IMEI para verificar");
      return;
    }

    atualizarCampo(
      "statusImei",
      validarIMEI(formulario.imei)
        ? "IMEI estruturalmente válido"
        : "IMEI inválido"
    );
  };

  const fazerLogin = async () => {
    if (!emailLogin || !senhaLogin) {
      setMensagemLogin("Preencha e-mail e senha.");
      return;
    }
  
    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailLogin,
      password: senhaLogin,
    });
  
    if (error) {
      setMensagemLogin(error.message);
      return;
    }
  
    if (data.user) {
      setUsuario({
        nome: data.user.email || "Administrador",
        email: data.user.email || emailLogin,
      });
      setMensagemLogin("");
      setAba("dashboard");
    }
  };

  const sair = async () => {
    await supabase.auth.signOut();
    setUsuario(null);
  };

  const salvarOrcamento = () => {
    if (!formulario.cliente || !formulario.aparelho || total <= 0) {
      setMensagemSistema("Preencha cliente, aparelho e ao menos um item com valor.");
      return;
    }

    const novoOrcamento: Orcamento = {
      id: gerarCodigo("ORC"),
      criadoEm: new Date().toLocaleString("pt-BR"),
      status: "Pendente",
      cliente: formulario.cliente,
      telefone: formulario.telefone,
      cpf: formulario.cpf,
      aparelho: formulario.aparelho,
      imei: formulario.imei,
      statusImei: formulario.statusImei,
      validade: formulario.validade,
      observacoes: formulario.observacoes,
      desconto: Number(formulario.desconto || 0),
      subtotal,
      total,
      itens: formulario.itens,
    };

    setOrcamentos((anterior) => [novoOrcamento, ...anterior]);
    setMensagemSistema(`Orçamento ${novoOrcamento.id} salvo com sucesso.`);
    setAba("orcamentos");
    limparFormulario();
  };

  const criarOS = (orcamento: Orcamento) => {
    const novaOS: OrdemServico = {
      id: gerarCodigo("OS"),
      orcamentoId: orcamento.id,
      cliente: orcamento.cliente,
      aparelho: orcamento.aparelho,
      imei: orcamento.imei,
      tecnico: "Técnico principal",
      entrada: new Date().toLocaleString("pt-BR"),
      status: "Aberta",
      valor: orcamento.total,
      defeito: orcamento.observacoes || "Defeito a confirmar na bancada",
      itens: orcamento.itens,
    };

    setOrdensServico((anterior) => [novaOS, ...anterior]);
    setOrcamentos((anterior) =>
      anterior.map((item) =>
        item.id === orcamento.id
          ? { ...item, status: "Virou OS", osId: novaOS.id }
          : item
      )
    );
    setMensagemSistema(`Orçamento ${orcamento.id} convertido em ${novaOS.id}.`);
    setAba("ordens");
  };

  const aprovarOrcamento = (id: string) => {
    setOrcamentos((anterior) =>
      anterior.map((item) =>
        item.id === id ? { ...item, status: "Aprovado" } : item
      )
    );
    setMensagemSistema(`Orçamento ${id} aprovado.`);
  };

  const atualizarStatusOS = (id: string, status: string) => {
    setOrdensServico((anterior) =>
      anterior.map((item) => (item.id === id ? { ...item, status } : item))
    );
  };

  const totalOrcamentos = orcamentos.length;
  const totalOrdens = ordensServico.length;
  const configuracaoPronta = Boolean(supabaseUrl && supabaseKey);
  const valorOrcamentos = orcamentos.reduce((acc, item) => acc + item.total, 0);
  const valorOrdens = ordensServico.reduce((acc, item) => acc + item.valor, 0);

  if (!usuario) {
    return (
      <div className="min-h-screen bg-slate-950 p-4 text-white md:p-8">
        <div className="mx-auto grid min-h-[90vh] max-w-6xl items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="mb-3 inline-flex rounded-full bg-blue-500/20 px-4 py-1 text-sm font-medium text-blue-300">
              Sistema para assistência técnica
            </p>
            <h1 className="text-4xl font-bold leading-tight md:text-5xl">
              Orçamento, login e ordem de serviço no mesmo painel.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-slate-300">
              Esta versão já salva os dados no navegador, cria orçamento,
              converte para OS e organiza tudo em um painel simples.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <CardResumo
                titulo="Orçamentos"
                valor="Salvar"
                detalhe="Grava no navegador"
              />
              <CardResumo
                titulo="OS"
                valor="Converter"
                detalhe="Sai do orçamento"
              />
              <CardResumo
                titulo="Login"
                valor="Pronto"
                detalhe="Acesso inicial"
              />
            </div>
          </div>

          <div className="rounded-[32px] border border-white/10 bg-white p-6 text-slate-900 shadow-2xl">
            <h2 className="text-2xl font-bold">Entrar no sistema</h2>
            <p className="mt-2 text-sm text-slate-500">
              Use qualquer e-mail e senha para testar esta versão visual.
            </p>

            <div className="mt-6 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  E-mail
                </label>
                <input
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500"
                  value={emailLogin}
                  onChange={(e) => setEmailLogin(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Senha
                </label>
                <input
                  type="password"
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500"
                  value={senhaLogin}
                  onChange={(e) => setSenhaLogin(e.target.value)}
                />
              </div>
            </div>

            {mensagemLogin && (
              <p className="mt-4 text-sm text-red-500">{mensagemLogin}</p>
            )}

            <button
              onClick={fazerLogin}
              className="mt-6 w-full rounded-2xl bg-slate-900 px-5 py-3 font-medium text-white transition hover:bg-slate-800"
            >
              Entrar
            </button>

            <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
              Quando eu conectar um backend real, aqui entra login de verdade
              com banco de dados.
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-col gap-4 rounded-3xl bg-slate-900 p-6 text-white shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-blue-300">Painel da assistência</p>
            <h1 className="text-3xl font-bold">
              {nomeEmpresa} • Sistema de Orçamento e Ordem de Serviço
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Logado como {usuario.email}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {["dashboard", "novo", "orcamentos", "ordens", "configuracoes"].map(
              (item) => (
                <button
                  key={item}
                  onClick={() => setAba(item)}
                  className={`rounded-2xl px-4 py-2 text-sm font-medium transition ${
                    aba === item
                      ? "bg-white text-slate-900"
                      : "bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  {item === "dashboard" && "Dashboard"}
                  {item === "novo" && "Novo orçamento"}
                  {item === "orcamentos" && "Orçamentos"}
                  {item === "ordens" && "Ordens de serviço"}
                  {item === "configuracoes" && "Configurações"}
                </button>
              )
            )}
            <button
              onClick={sair}
              className="rounded-2xl border border-white/20 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
            >
              Sair
            </button>
          </div>
        </header>

        {mensagemSistema && (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {mensagemSistema}
          </div>
        )}

        {aba === "dashboard" && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-4">
              <CardResumo
                titulo="Orçamentos"
                valor={String(totalOrcamentos)}
                detalhe="Total salvos"
              />
              <CardResumo
                titulo="Ordens de serviço"
                valor={String(totalOrdens)}
                detalhe="Total abertas/criadas"
              />
              <CardResumo
                titulo="Valor em orçamentos"
                valor={moeda(valorOrcamentos)}
                detalhe="Soma de todos"
              />
              <CardResumo
                titulo="Valor em OS"
                valor={moeda(valorOrdens)}
                detalhe="Soma das OS"
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900">
                    Últimos orçamentos
                  </h2>
                  <Badge tone="blue">{orcamentos.length} itens</Badge>
                </div>
                <div className="space-y-3">
                  {orcamentos.length === 0 && (
                    <p className="text-sm text-slate-500">
                      Nenhum orçamento salvo ainda.
                    </p>
                  )}
                  {orcamentos.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 p-4"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {item.id} • {item.cliente}
                          </p>
                          <p className="text-sm text-slate-500">
                            {item.aparelho}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-slate-900">
                            {moeda(item.total)}
                          </p>
                          <p className="text-xs text-slate-400">
                            {item.criadoEm}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900">
                    Últimas ordens de serviço
                  </h2>
                  <Badge tone="yellow">{ordensServico.length} itens</Badge>
                </div>
                <div className="space-y-3">
                  {ordensServico.length === 0 && (
                    <p className="text-sm text-slate-500">
                      Nenhuma OS criada ainda.
                    </p>
                  )}
                  {ordensServico.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 p-4"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {item.id} • {item.cliente}
                          </p>
                          <p className="text-sm text-slate-500">
                            {item.aparelho}
                          </p>
                        </div>
                        <Badge
                          tone={
                            item.status === "Concluída" ? "green" : "yellow"
                          }
                        >
                          {item.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {aba === "novo" && (
          <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-blue-600">
                    Novo cadastro
                  </p>
                  <h2 className="text-3xl font-bold text-slate-900">
                    Orçamento
                  </h2>
                  <p className="mt-2 text-sm text-slate-500">
                    Preencha os dados e salve no painel.
                  </p>
                </div>
                <button
                  onClick={limparFormulario}
                  className="rounded-2xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Limpar
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Nome do cliente
                  </label>
                  <input
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500"
                    value={formulario.cliente}
                    onChange={(e) => atualizarCampo("cliente", e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Telefone
                  </label>
                  <input
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500"
                    value={formulario.telefone}
                    onChange={(e) => atualizarCampo("telefone", e.target.value)}
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    CPF
                  </label>
                  <input
                    className={`w-full rounded-2xl border px-4 py-3 outline-none transition ${
                      cpfValido === null
                        ? "border-slate-300 focus:border-blue-500"
                        : cpfValido
                        ? "border-emerald-400 focus:border-emerald-500"
                        : "border-red-400 focus:border-red-500"
                    }`}
                    placeholder="000.000.000-00"
                    value={formulario.cpf}
                    onChange={(e) => atualizarCampo("cpf", formatarCPF(e.target.value))}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Aparelho
                  </label>
                  <input
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500"
                    value={formulario.aparelho}
                    onChange={(e) => atualizarCampo("aparelho", e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    IMEI
                  </label>
                  <input
                    className={`w-full rounded-2xl border px-4 py-3 outline-none transition ${
                      imeiValido === null
                        ? "border-slate-300 focus:border-blue-500"
                        : imeiValido
                        ? "border-emerald-400 focus:border-emerald-500"
                        : "border-red-400 focus:border-red-500"
                    }`}
                    placeholder="15 números"
                    value={formulario.imei}
                    onChange={(e) =>
                      atualizarCampo(
                        "imei",
                        limparNumero(e.target.value).slice(0, 15)
                      )
                    }
                  />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-400">
                      {formulario.statusImei}
                    </p>
                    <button
                      onClick={verificarImei}
                      className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      Verificar IMEI
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Validade
                  </label>
                  <input
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500"
                    value={formulario.validade}
                    onChange={(e) => atualizarCampo("validade", e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Desconto
                  </label>
                  <input
                    type="number"
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500"
                    value={formulario.desconto}
                    onChange={(e) =>
                      atualizarCampo("desconto", Number(e.target.value))
                    }
                  />
                </div>
              </div>

              <div className="mt-8">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-slate-900">
                    Itens do orçamento
                  </h3>
                  <button
                    onClick={adicionarItem}
                    className="rounded-2xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
                  >
                    Adicionar item
                  </button>
                </div>
                <div className="space-y-3">
                  {formulario.itens.map((item, index) => {
                    const totalItem = item.quantidade * item.valorUnitario;
                    return (
                      <div
                        key={index}
                        className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-[2fr_120px_160px_140px_90px]"
                      >
                        <input
                          className="rounded-xl border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500"
                          placeholder="Descrição"
                          value={item.descricao}
                          onChange={(e) =>
                            atualizarItem(index, "descricao", e.target.value)
                          }
                        />
                        <input
                          type="number"
                          className="rounded-xl border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500"
                          value={item.quantidade}
                          onChange={(e) =>
                            atualizarItem(index, "quantidade", e.target.value)
                          }
                        />
                        <input
                          type="number"
                          className="rounded-xl border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500"
                          value={item.valorUnitario}
                          onChange={(e) =>
                            atualizarItem(
                              index,
                              "valorUnitario",
                              e.target.value
                            )
                          }
                        />
                        <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-700">
                          {moeda(totalItem)}
                        </div>
                        <button
                          onClick={() => removerItem(index)}
                          className="rounded-xl border border-red-200 px-3 py-3 text-sm font-medium text-red-600 transition hover:bg-red-50"
                        >
                          Remover
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Observações
                </label>
                <textarea
                  className="min-h-[110px] w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500"
                  value={formulario.observacoes}
                  onChange={(e) =>
                    atualizarCampo("observacoes", e.target.value)
                  }
                />
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={salvarOrcamento}
                  className="rounded-2xl bg-slate-900 px-5 py-3 font-medium text-white transition hover:bg-slate-800"
                >
                  Salvar orçamento
                </button>
                <button
                  onClick={() => window.print()}
                  className="rounded-2xl border border-slate-300 px-5 py-3 font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Imprimir / PDF
                </button>
              </div>
            </section>

            <aside className="rounded-3xl bg-slate-900 p-6 text-white shadow-sm">
              <div className="mb-6">
                <p className="text-sm text-blue-300">Pré-visualização</p>
                <h2 className="text-2xl font-bold">Orçamento</h2>
              </div>

              <div className="space-y-2 text-sm text-slate-300">
                <p>
                  <span className="text-slate-400">Cliente:</span>{" "}
                  {formulario.cliente || "Não informado"}
                </p>
                <p>
                  <span className="text-slate-400">Telefone:</span>{" "}
                  {formulario.telefone || "Não informado"}
                </p>
                <p>
                  <span className="text-slate-400">CPF:</span>{" "}
                  {formulario.cpf || "Não informado"}
                </p>
                <p>
                  <span className="text-slate-400">Aparelho:</span>{" "}
                  {formulario.aparelho || "Não informado"}
                </p>
                <p>
                  <span className="text-slate-400">IMEI:</span>{" "}
                  {formulario.imei || "Não informado"}
                </p>
                <p>
                  <span className="text-slate-400">Status IMEI:</span>{" "}
                  {formulario.statusImei}
                </p>
                <p>
                  <span className="text-slate-400">Validade:</span>{" "}
                  {formulario.validade}
                </p>
              </div>

              <div className="my-6 h-px bg-slate-700" />

              <div className="space-y-3">
                {formulario.itens.map((item, index) => (
                  <div key={index} className="rounded-2xl bg-slate-800 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-white">
                          {item.descricao || `Item ${index + 1}`}
                        </p>
                        <p className="text-sm text-slate-400">
                          {item.quantidade} x {moeda(item.valorUnitario)}
                        </p>
                      </div>
                      <p className="font-semibold text-white">
                        {moeda(item.quantidade * item.valorUnitario)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="my-6 h-px bg-slate-700" />

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-300">
                  <span>Subtotal</span>
                  <span>{moeda(subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Desconto</span>
                  <span>- {moeda(formulario.desconto)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold text-white">
                  <span>Total</span>
                  <span>{moeda(total)}</span>
                </div>
              </div>
            </aside>
          </div>
        )}

        {aba === "orcamentos" && (
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Orçamentos salvos
                </h2>
                <p className="text-sm text-slate-500">
                  Eles ficam gravados no navegador nesta versão.
                </p>
              </div>
              <Badge tone="blue">{orcamentos.length} orçamentos</Badge>
            </div>

            <div className="space-y-4">
              {orcamentos.length === 0 && (
                <p className="text-sm text-slate-500">
                  Nenhum orçamento salvo ainda.
                </p>
              )}
              {orcamentos.map((item) => (
                <div
                  key={item.id}
                  className="rounded-3xl border border-slate-200 p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-slate-900">
                          {item.id}
                        </h3>
                        <Badge
                          tone={
                            item.status === "Aprovado"
                              ? "green"
                              : item.status === "Virou OS"
                              ? "yellow"
                              : "slate"
                          }
                        >
                          {item.status}
                        </Badge>
                      </div>
                      <p className="mt-2 text-sm text-slate-600">
                        {item.cliente} • {item.aparelho}
                      </p>
                      <p className="text-sm text-slate-400">
                        Criado em {item.criadoEm}
                      </p>
                      <p className="mt-2 text-sm text-slate-500">
                        IMEI: {item.imei || "Não informado"} • CPF:{" "}
                        {item.cpf || "Não informado"}
                      </p>
                    </div>
                    <div className="text-left lg:text-right">
                      <p className="text-2xl font-bold text-slate-900">
                        {moeda(item.total)}
                      </p>
                      <p className="text-sm text-slate-400">
                        {item.itens.length} item(ns)
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      onClick={() => aprovarOrcamento(item.id)}
                      className="rounded-2xl border border-emerald-200 px-4 py-2 text-sm font-medium text-emerald-700 transition hover:bg-emerald-50"
                    >
                      Aprovar
                    </button>
                    <button
                      onClick={() => criarOS(item)}
                      className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
                    >
                      Criar OS
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {aba === "ordens" && (
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Ordens de serviço
                </h2>
                <p className="text-sm text-slate-500">
                  Geradas a partir dos orçamentos aprovados ou convertidos.
                </p>
              </div>
              <Badge tone="yellow">{ordensServico.length} OS</Badge>
            </div>

            <div className="space-y-4">
              {ordensServico.length === 0 && (
                <p className="text-sm text-slate-500">
                  Nenhuma ordem de serviço criada ainda.
                </p>
              )}
              {ordensServico.map((item) => (
                <div
                  key={item.id}
                  className="rounded-3xl border border-slate-200 p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-slate-900">
                          {item.id}
                        </h3>
                        <Badge
                          tone={
                            item.status === "Concluída"
                              ? "green"
                              : item.status === "Em andamento"
                              ? "blue"
                              : "yellow"
                          }
                        >
                          {item.status}
                        </Badge>
                      </div>
                      <p className="mt-2 text-sm text-slate-600">
                        {item.cliente} • {item.aparelho}
                      </p>
                      <p className="text-sm text-slate-400">
                        Origem: {item.orcamentoId} • Entrada: {item.entrada}
                      </p>
                      <p className="mt-2 text-sm text-slate-500">
                        Defeito/observação: {item.defeito}
                      </p>
                    </div>
                    <div className="text-left lg:text-right">
                      <p className="text-2xl font-bold text-slate-900">
                        {moeda(item.valor)}
                      </p>
                      <p className="text-sm text-slate-400">
                        Técnico: {item.tecnico}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      onClick={() =>
                        atualizarStatusOS(item.id, "Em andamento")
                      }
                      className="rounded-2xl border border-blue-200 px-4 py-2 text-sm font-medium text-blue-700 transition hover:bg-blue-50"
                    >
                      Em andamento
                    </button>
                    <button
                      onClick={() =>
                        atualizarStatusOS(item.id, "Concluída")
                      }
                      className="rounded-2xl border border-emerald-200 px-4 py-2 text-sm font-medium text-emerald-700 transition hover:bg-emerald-50"
                    >
                      Concluir
                    </button>
                    <button
                      onClick={() => atualizarStatusOS(item.id, "Entregue")}
                      className="rounded-2xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      Entregue
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {aba === "configuracoes" && (
          <section className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-6">
                <p className="text-sm font-medium text-blue-600">
                  Preparação para produção
                </p>
                <h2 className="text-2xl font-bold text-slate-900">
                  Configurações do sistema
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  Aqui eu deixei tudo organizado para a próxima etapa de conexão
                  real com Supabase e publicação.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Nome da empresa
                  </label>
                  <input
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500"
                    value={nomeEmpresa}
                    onChange={(e) => setNomeEmpresa(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Project URL do Supabase
                  </label>
                  <input
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500"
                    placeholder="Cole aqui a URL do projeto"
                    value={supabaseUrl}
                    onChange={(e) => setSupabaseUrl(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Publishable key
                  </label>
                  <input
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500"
                    placeholder="Cole aqui a chave pública"
                    value={supabaseKey}
                    onChange={(e) => setSupabaseKey(e.target.value)}
                  />
                </div>
              </div>

              <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                Esta aba é a ponte entre o protótipo e a versão real. Quando
                formos transformar em app publicado, usaremos esses dados para
                login verdadeiro, salvar orçamento no banco e listar OS em tempo
                real.
              </div>
            </div>

            <div className="rounded-3xl bg-slate-900 p-6 text-white shadow-sm">
              <p className="text-sm text-blue-300">Checklist</p>
              <h3 className="mt-1 text-2xl font-bold">Próximo passo certo</h3>
              <div className="mt-6 space-y-4">
                <div className="rounded-2xl bg-slate-800 p-4">
                  <div className="flex items-center justify-between">
                    <span>Banco criado no Supabase</span>
                    <Badge tone="green">feito</Badge>
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-800 p-4">
                  <div className="flex items-center justify-between">
                    <span>Project URL</span>
                    <Badge tone={supabaseUrl ? "green" : "yellow"}>
                      {supabaseUrl ? "ok" : "falta"}
                    </Badge>
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-800 p-4">
                  <div className="flex items-center justify-between">
                    <span>Publishable key</span>
                    <Badge tone={supabaseKey ? "green" : "yellow"}>
                      {supabaseKey ? "ok" : "falta"}
                    </Badge>
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-800 p-4">
                  <div className="flex items-center justify-between">
                    <span>Pronto para produção</span>
                    <Badge tone={configuracaoPronta ? "green" : "red"}>
                      {configuracaoPronta ? "quase lá" : "pendente"}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}