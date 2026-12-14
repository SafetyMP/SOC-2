# Local examples

These inputs exercise the reference engine and development services. The [GitHub assessor](../docs/guides/local-github-assessment.md) collects its own evidence and never applies example waivers.

| Directory | Used by |
| --- | --- |
| [fixtures](fixtures/) | [Configured jobs](../engine/jobs.yaml) read synthetic account, storage, change, logging and network records. |
| [procedural](procedural/README.md) | The [procedural sensor](../sensors/procedural.py) checks a sample manifest for document presence and review dates. |
| [exceptions](exceptions/README.md) | The [waiver evaluator](../engine/waivers.py) applies the sample exception to eligible findings. |
| [terraform](terraform/main.tf) | [The infrastructure check](../scripts/iac_gate.sh) plans a deliberately flawed example in warning mode. |
| [locker](locker/Dockerfile) | [Docker Compose](../docker-compose.yml) builds the optional local [evidence locker](../evidence/README.md). |

Run commands from the repository root. Follow the [fixture walkthrough](../demo/README.md#generate-and-inspect-a-fixture-report) to generate a report without starting Docker. The published sample links to its original source revision, so its paths can differ from this checkout.
