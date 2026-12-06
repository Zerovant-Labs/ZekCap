import { createHash } from "crypto";
import { execFileSync } from "child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "fs";
import { join, resolve } from "path";

function sha256File(pathStr: string): string {
  return createHash("sha256").update(readFileSync(pathStr)).digest("hex");
}

function collectFiles(dir: string, exts: string[]): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "target" || name === "bindings") {
      continue;
    }
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectFiles(full, exts));
    } else if (exts.some((e) => full.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

interface CircuitArtifactEntry {
  path: string;
  bytes?: number;
  sha256: string;
}

interface CircuitManifest {
  circuitName: string;
  nPublic: number;
  artifacts: {
    wasm: CircuitArtifactEntry;
    zkey: CircuitArtifactEntry;
    verificationKey: CircuitArtifactEntry;
    r1cs: { bytes?: number; sha256: string };
  };
}

interface DeployedContractEntry {
  contractId?: string;
  wasmPath?: string;
  wasmHash?: string;
}

const EXPECTED_CONTRACT_WASMS: Record<string, string> = {
  // Legacy V1 core + lending markets
  credentialRegistry: "target/wasm32v1-none/release/credential_registry.wasm",
  policyRegistry: "target/wasm32v1-none/release/policy_registry.wasm",
  zkVerifier: "target/wasm32v1-none/release/zk_verifier.wasm",
  creditController: "target/wasm32v1-none/release/credit_controller.wasm",
  marketA: "target/wasm32v1-none/release/lending_market.wasm",
  marketB: "target/wasm32v1-none/release/lending_market.wasm",
  // ADR-0004 native XLM markets
  xlmMarketQ: "target/wasm32v1-none/release/xlm_market.wasm",
  xlmMarketO: "target/wasm32v1-none/release/xlm_market.wasm",
  // V3 core registries, verifier, and controller
  assetRegistry: "target/wasm32v1-none/release/asset_registry.wasm",
  oracleRouter: "target/wasm32v1-none/release/oracle_router.wasm",
  tierPolicyRegistry: "target/wasm32v1-none/release/tier_policy_registry.wasm",
  zkVerifierV3: "target/wasm32v1-none/release/zk_verifier_v3.wasm",
  creditControllerV3: "target/wasm32v1-none/release/credit_controller_v3.wasm",
  // V3 multi-asset lending vaults
  vaultUsdc: "target/wasm32v1-none/release/lending_vault.wasm",
  vaultEurc: "target/wasm32v1-none/release/lending_vault.wasm",
  vaultUsdt0: "target/wasm32v1-none/release/lending_vault.wasm",
  vaultEth: "target/wasm32v1-none/release/lending_vault.wasm",
  // V3 multi-asset lending markets
  marketV3Usdc: "target/wasm32v1-none/release/lending_market_v3.wasm",
  marketV3Eurc: "target/wasm32v1-none/release/lending_market_v3.wasm",
  marketV3Usdt0: "target/wasm32v1-none/release/lending_market_v3.wasm",
  marketV3Eth: "target/wasm32v1-none/release/lending_market_v3.wasm",
};

function verifyCircuitArtifacts(params: {
  label: string;
  sourceDir: string;
  webDir: string;
}): CircuitManifest {
  const { label, sourceDir, webDir } = params;
  const sourceManifestPath = join(resolve(sourceDir), "manifest.json");
  const webManifestPath = join(resolve(webDir), "manifest.json");
  if (!existsSync(sourceManifestPath)) {
    throw new Error(`Missing ${label} circuit manifest: ${sourceManifestPath}`);
  }
  if (!existsSync(webManifestPath)) {
    throw new Error(`Missing published ${label} web manifest: ${webManifestPath}`);
  }
  const sourceRaw = readFileSync(sourceManifestPath, "utf8");
  const webRaw = readFileSync(webManifestPath, "utf8");
  if (webRaw !== sourceRaw) {
    throw new Error(
      `${label} circuit manifest differs between ${sourceDir} and ${webDir}!`
    );
  }
  const manifest = JSON.parse(sourceRaw) as CircuitManifest;

  for (const dir of [resolve(sourceDir), resolve(webDir)]) {
    const wasmFile = join(dir, manifest.artifacts.wasm.path);
    const zkeyFile = join(dir, manifest.artifacts.zkey.path);
    const vkFile = join(dir, manifest.artifacts.verificationKey.path);
    for (const [artifactKind, file, entry] of [
      ["wasm", wasmFile, manifest.artifacts.wasm],
      ["zkey", zkeyFile, manifest.artifacts.zkey],
      ["verificationKey", vkFile, manifest.artifacts.verificationKey],
    ] as const) {
      if (!existsSync(file)) throw new Error(`Missing ${label} ${artifactKind} in ${dir}: ${file}`);
      if (entry.bytes !== undefined) {
        const actualBytes = statSync(file).size;
        if (actualBytes !== entry.bytes) {
          throw new Error(
            `${label} size mismatch for ${file}: expected=${entry.bytes}, actual=${actualBytes}`
          );
        }
      }
      const actualSha = sha256File(file);
      if (actualSha !== entry.sha256) {
        throw new Error(
          `${label} checksum mismatch for ${file}: expected=${entry.sha256}, actual=${actualSha}`
        );
      }
    }
    // Check WASM magic header 0x00 0x61 0x73 0x6d
    const magic = readFileSync(wasmFile).subarray(0, 4);
    if (!magic.equals(Buffer.from([0x00, 0x61, 0x73, 0x6d]))) {
      throw new Error(`Invalid ${label} WASM magic bytes in ${wasmFile}`);
    }
  }
  console.log(
    `[verify] ${label} ZK circuit WASM/zkey/VK artifacts match SHA-256 manifest (${manifest.circuitName}, nPublic=${manifest.nPublic}).`
  );
  return manifest;
}

function verifyDemoPassports(fileName: string, expectedPrefix: string): void {
  const deploymentPath = resolve("deployments/testnet", fileName);
  const webPath = resolve("apps/web/public/deployments", fileName);
  if (!existsSync(deploymentPath)) {
    throw new Error(`Missing demo passports file: ${deploymentPath}`);
  }
  if (!existsSync(webPath)) {
    throw new Error(`Missing published web demo passports file: ${webPath}`);
  }
  const passportsRaw = readFileSync(deploymentPath, "utf8");
  if (readFileSync(webPath, "utf8") !== passportsRaw) {
    throw new Error(
      `Published ${fileName} differs between deployments/testnet/ and apps/web/public/deployments/.`
    );
  }
  const demo = JSON.parse(passportsRaw) as { passports: { envelope: { subjectRef: string } }[] };
  if (demo.passports.length === 0) {
    throw new Error(`${fileName} contains zero passports!`);
  }
  if (demo.passports.some((p) => !p.envelope.subjectRef.startsWith(expectedPrefix))) {
    throw new Error(`${fileName} contains a credential without "${expectedPrefix}" prefix!`);
  }
  console.log(
    `[verify] ${fileName}: ${demo.passports.length} public demo passports match and hold no other credential.`
  );
}

function verifyOnChainVkMetadata(
  contractName: string,
  contractId: string,
  manifest: CircuitManifest
): void {
  const vkMetaOut = execFileSync(
    "stellar",
    [
      "contract",
      "invoke",
      "--id",
      contractId,
      "--source-account",
      "zekcap-deployer",
      "--network",
      "testnet",
      "--",
      "vk_metadata",
    ],
    { encoding: "utf8" }
  ).trim();
  const parsed = JSON.parse(vkMetaOut) as [string, string, number];
  if (
    parsed[0] !== manifest.artifacts.r1cs.sha256 ||
    parsed[1] !== manifest.artifacts.verificationKey.sha256 ||
    parsed[2] !== manifest.nPublic
  ) {
    throw new Error(
      `On-chain ${contractName} vk_metadata mismatch! on-chain=${vkMetaOut}, manifest=[${manifest.artifacts.r1cs.sha256}, ${manifest.artifacts.verificationKey.sha256}, ${manifest.nPublic}]`
    );
  }
  console.log(
    `[verify] On-chain ${contractName} vk_metadata verified (${contractId}, nPublic=${parsed[2]}, vkHash=${parsed[1].slice(0, 12)}...).`
  );
}

async function main() {
  const offlineMode = process.argv.includes("--offline");

  const v1Manifest = verifyCircuitArtifacts({
    label: "V1",
    sourceDir: "circuits/artifacts",
    webDir: "apps/web/public/artifacts",
  });
  const v3Manifest = verifyCircuitArtifacts({
    label: "V3",
    sourceDir: "circuits/artifacts-v3",
    webDir: "apps/web/public/artifacts/v3",
  });

  // Verify bundled 3D WebGL point-cloud model manifest, SHA-256 checksum, byte size & glTF magic
  const modelManifestPath = resolve("apps/web/public/models/manifest.json");
  if (!existsSync(modelManifestPath)) {
    throw new Error(`Missing 3D hero model manifest: ${modelManifestPath}`);
  }
  const modelManifest = JSON.parse(readFileSync(modelManifestPath, "utf8")) as {
    model: string;
    path: string;
    bytes: number;
    sha256: string;
  };
  const modelGlbPath = join(resolve("apps/web/public/models"), modelManifest.path);
  if (!existsSync(modelGlbPath)) {
    throw new Error(`Missing bundled 3D model binary: ${modelGlbPath}`);
  }
  const glbBytes = readFileSync(modelGlbPath);
  if (glbBytes.length !== modelManifest.bytes) {
    throw new Error(
      `Model byte size mismatch for ${modelGlbPath}: expected=${modelManifest.bytes}, actual=${glbBytes.length}`
    );
  }
  const actualGlbSha = sha256File(modelGlbPath);
  if (actualGlbSha !== modelManifest.sha256) {
    throw new Error(
      `Model SHA-256 mismatch for ${modelGlbPath}: expected=${modelManifest.sha256}, actual=${actualGlbSha}`
    );
  }
  if (!glbBytes.subarray(0, 4).equals(Buffer.from("glTF", "ascii"))) {
    throw new Error(`Invalid binary glTF magic bytes in ${modelGlbPath}`);
  }
  console.log(
    `[verify] Bundled 3D model '${modelManifest.path}' (${glbBytes.length} bytes) matches SHA-256 manifest.`
  );

  verifyDemoPassports("demo-passports.json", "public-demo-");
  verifyDemoPassports("demo-passports-v3.json", "public-v3-");

  // Check zero hardcoded C... contract IDs in runtime scripts/ & apps/ (excluding frozen test-vector generators)
  const SKIP_HARDCODE_SCAN = new Set([
    "gen-golden-vectors.ts",
    "gen-rust-v1-vectors.ts",
    "m0-verify-testnet.mjs",
  ]);
  const filesToScan = [
    ...collectFiles(resolve("scripts"), [".ts", ".mjs"]).filter(
      (p) => !SKIP_HARDCODE_SCAN.has(p.split(/[\\/]/).pop() ?? "")
    ),
    ...collectFiles(resolve("apps/web"), [".ts", ".tsx"]),
  ];
  const contractIdRegex = /C[A-Z2-7]{55}/g;
  // Allowlist known protocol constant: Testnet Native XLM SAC only if used as network constant
  const ALLOW_NATIVE_XLM_SAC = new Set([
    "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  ]);
  for (const f of filesToScan) {
    const src = readFileSync(f, "utf8");
    const matches = src.match(contractIdRegex) ?? [];
    for (const id of matches) {
      if (!ALLOW_NATIVE_XLM_SAC.has(id)) {
        throw new Error(`Hardcoded Soroban contract ID "${id}" detected in ${f}!`);
      }
    }
  }
  console.log("[verify] Confirmed zero hardcoded ZekCap contract IDs in scripts/ & apps/web.");

  // Cross-check on-chain vk_metadata + WASM hashes against caatinga.artifacts.json if deployed
  const caatingaPath = resolve("caatinga.artifacts.json");
  if (existsSync(caatingaPath)) {
    const ctg = JSON.parse(readFileSync(caatingaPath, "utf8"));
    const contracts = (ctg?.networks?.testnet?.contracts ?? {}) as Record<
      string,
      DeployedContractEntry | undefined
    >;

    const unmappedContracts = Object.keys(contracts).filter(
      (name) => !(name in EXPECTED_CONTRACT_WASMS)
    );
    if (unmappedContracts.length > 0) {
      throw new Error(
        `Unmapped contract(s) in caatinga.artifacts.json: ${unmappedContracts.join(", ")}`
      );
    }

    let verifiedLocalWasms = 0;
    for (const [name, relWasm] of Object.entries(EXPECTED_CONTRACT_WASMS)) {
      const entry = contracts[name];
      if (!entry?.contractId) {
        throw new Error(`Missing deployed contract entry "${name}" in caatinga.artifacts.json.`);
      }
      if (entry.wasmPath && entry.wasmPath.replace(/^\.\//, "") !== relWasm) {
        throw new Error(
          `Contract "${name}" wasmPath mismatch in caatinga.artifacts.json: expected=${relWasm}, actual=${entry.wasmPath}`
        );
      }
      const localWasm = resolve(relWasm);
      if (existsSync(localWasm)) {
        const localHash = sha256File(localWasm);
        if (entry.wasmHash && entry.wasmHash !== localHash) {
          throw new Error(
            `Desync detected on "${name}": deployed wasmHash=${entry.wasmHash} != local=${localHash}. Run ctg deploy / ctg upgrade!`
          );
        }
        verifiedLocalWasms += 1;
      }
    }
    console.log(
      `[verify] Enumerated all ${Object.keys(EXPECTED_CONTRACT_WASMS).length} contract WASM mappings (${verifiedLocalWasms} local WASMs verified).`
    );

    if (!offlineMode) {
      for (const [verifierName, manifest] of [
        ["zkVerifier", v1Manifest],
        ["zkVerifierV3", v3Manifest],
      ] as const) {
        const contractId = contracts[verifierName]?.contractId;
        if (!contractId) {
          throw new Error(`Missing ${verifierName}.contractId in caatinga.artifacts.json.`);
        }
        verifyOnChainVkMetadata(verifierName, contractId, manifest);
      }
    } else {
      console.log(
        "[verify] Skipped live Testnet zkVerifier.vk_metadata() & zkVerifierV3.vk_metadata() calls (--offline mode)."
      );
    }
  }
  console.log("[verify] All artifact checks PASSED.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
