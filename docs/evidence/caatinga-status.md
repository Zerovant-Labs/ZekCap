# Caatinga wiring and status on Testnet

## Current deployment: 21 instances (V1 and V3), 2026-12-06 (verified 2026-12-06 UTC)

Recorded with `ctg 3.14.0` against the current 2026-12-06 deployment in [caatinga.artifacts.json](../../caatinga.artifacts.json). Both commands only read from the network; nothing was signed or submitted. Repeated "untested Stellar CLI version" warnings (FL-004) in `ctg smoke` are omitted, output is otherwise unedited.

```text
$ ctg status --network testnet --strict
✔ Project: zekcap

ℹ Network: testnet (flag)
ℹ CONTRACT            CONTRACT ID  WASM HASH  DEPLOYED  BINDINGS  DEPS
ℹ ──────────────────  ───────────  ─────────  ────────  ────────  ───────────────────────────────────────────────────────────────────────────────────────────────────
ℹ credentialRegistry  CCSB3…POUJ   e6995a48   ✓         fresh     —
ℹ policyRegistry      CDUXJ…DUB7   cd66f959   ✓         fresh     —
ℹ zkVerifier          CC5CS…F6VF   86ccefe3   ✓         fresh     —
ℹ creditController    CAHXZ…WYSU   a9d324b6   ✓         fresh     credentialRegistry, policyRegistry, zkVerifier
ℹ marketA             CBQI2…DFCS   7f105713   ✓         fresh     creditController, policyRegistry
ℹ marketB             CAPJC…IMHT   7f105713   ✓         fresh     creditController, policyRegistry
ℹ xlmMarketQ          CAPG7…34PZ   2952fd93   ✓         fresh     creditController, policyRegistry
ℹ xlmMarketO          CBM7Z…L27M   2952fd93   ✓         fresh     creditController, policyRegistry
ℹ assetRegistry       CD37R…7XQG   744b8cfe   ✓         fresh     —
ℹ oracleRouter        CDZFP…XKCV   ebad5182   ✓         fresh     assetRegistry
ℹ tierPolicyRegistry  CB32R…LK66   926a05b9   ✓         fresh     —
ℹ zkVerifierV3        CD6V5…NG7X   34586331   ✓         fresh     —
ℹ creditControllerV3  CB3RW…JFDO   30492f72   ✓         fresh     credentialRegistry, tierPolicyRegistry, zkVerifierV3, oracleRouter, assetRegistry, creditController
ℹ vaultUsdc           CDNUR…ONK3   e21c36d6   ✓         fresh     —
ℹ vaultEurc           CA4DC…EC3L   e21c36d6   ✓         fresh     —
ℹ vaultUsdt0          CB5FA…6EP7   e21c36d6   ✓         fresh     —
ℹ vaultEth            CBEVY…QIQC   e21c36d6   ✓         fresh     —
ℹ marketV3Usdc        CAIHS…I5BK   7564f870   ✓         fresh     creditControllerV3, vaultUsdc, oracleRouter, tierPolicyRegistry
ℹ marketV3Eurc        CBBE2…GXUT   7564f870   ✓         fresh     creditControllerV3, vaultEurc, oracleRouter, tierPolicyRegistry
ℹ marketV3Usdt0       CB5CG…PHNH   7564f870   ✓         fresh     creditControllerV3, vaultUsdt0, oracleRouter, tierPolicyRegistry
ℹ marketV3Eth         CCFVP…CNJ4   7564f870   ✓         fresh     creditControllerV3, vaultEth, oracleRouter, tierPolicyRegistry
exit 0
```

```text
$ ctg smoke --network testnet --source zekcap-deployer
ℹ Network: testnet (flag)
✔ xlmMarketO.get_pool
✔ xlmMarketQ.get_pool
✔ credentialRegistry.is_issuer
✔ zkVerifier.vk_metadata
✔ creditController.is_market_enabled
✔ creditController.is_market_enabled
✔ marketA.get_pool
✔ marketB.get_pool
✔ Smoke passed (8 reads)
exit 0
```

The V3 links (vault to market, market to controller, asset per market) are checked by the `postDeployRead` steps of `ctg wire` in [caatinga.config.ts](../../caatinga.config.ts), not by `ctg smoke`.

## Earlier record: first clean V1 deployment, 2026-12-02

The sections below were recorded before the V1 contracts were redeployed, so their contract IDs and hashes differ from the current deployment. They are kept because they show the wire read-back catching a wrong dependency.

### ctg wire

Every setup step lives in `postDeploy`: `init_domains` (the controller derives both proof domains from its own address on-chain), the issuer, both market registrations and both market owners. `postDeployRead` then reads every dependency link back from the chain: the controller's registries and verifier, each market's controller and policy registry, market enablement and owners. This is a repeat run on the same deployment: every call is idempotent.

```text
$ ctg wire --network testnet --source zekcap-admin
ℹ Network: testnet (flag)
✔ Wire complete
ℹ   creditController.init_domains
ℹ   credentialRegistry.set_issuer
ℹ   creditController.register_market
ℹ   creditController.register_market
ℹ   policyRegistry.register_market_owner
ℹ   policyRegistry.register_market_owner
ℹ   credentialRegistry.is_issuer
ℹ   creditController.credential_registry
ℹ   creditController.policy_registry
ℹ   creditController.verifier
ℹ   creditController.get_proof_domain
ℹ   marketA.controller
ℹ   marketA.policy_registry
ℹ   creditController.is_market_enabled
ℹ   policyRegistry.get_market_owner
ℹ   marketB.controller
ℹ   marketB.policy_registry
ℹ   creditController.is_market_enabled
ℹ   policyRegistry.get_market_owner
exit 0
```

### ctg wire with a wrong expectation

The expected controller of Market A was temporarily replaced with the verifier address. The read-back resolves `${contracts.*.contractId}` and catches the mismatch.

```text
$ ctg wire --network testnet --source zekcap-admin
ℹ Network: testnet (flag)

──────────────────────────────────────────────────
  ✖ Error
──────────────────────────────────────────────────
  Verification failed for "marketA.controller".

  Code: CAATINGA_POST_DEPLOY_VERIFY_FAILED

  Hint: Expected contains "CBRSUNEBELW73NM5VGBRUPHIVJ7SG24RQFNVYIR7AV7YRJYYXQW5HKX5" but got ""CAIJKSJUK3S4ZCIGJA4OLX2PA7JAZZ2FIRYHBYM2A2RSIJ7UFYKQF6HC"".
──────────────────────────────────────────────────
exit 1
```

### ctg status

```text
$ ctg status --network testnet --strict
✔ Project: zekcap

ℹ Network: testnet (flag)
ℹ CONTRACT            CONTRACT ID  WASM HASH  DEPLOYED  BINDINGS  DEPS
ℹ ──────────────────  ───────────  ─────────  ────────  ────────  ──────────────────────────────────────────────
ℹ credentialRegistry  CC734…6FH3   ce41acbd   ✓         fresh     —
ℹ policyRegistry      CAUQA…T6JA   0c299286   ✓         fresh     —
ℹ zkVerifier          CBRSU…HKX5   6cf76f3c   ✓         fresh     —
ℹ creditController    CAIJK…F6HC   6f051a53   ✓         fresh     credentialRegistry, policyRegistry, zkVerifier
ℹ marketA             CDOO7…F7DE   3888a691   ✓         fresh     creditController, policyRegistry
ℹ marketB             CD7IB…LAQT   3888a691   ✓         fresh     creditController, policyRegistry
exit 0
```

### ctg smoke

```text
$ ctg smoke --network testnet --source zekcap-deployer
ℹ Network: testnet (flag)
✔ credentialRegistry.is_issuer
✔ zkVerifier.vk_metadata
✔ creditController.is_market_enabled
✔ creditController.is_market_enabled
✔ marketA.get_pool
✔ marketB.get_pool
✔ Smoke passed (6 reads)
exit 0
```
