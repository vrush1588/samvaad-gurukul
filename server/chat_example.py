import os
from pathlib import Path

from dotenv import load_dotenv
from sarvamai import SarvamAI


def main() -> None:
    load_dotenv(Path(__file__).with_name(".env"))

    api_key = os.getenv("SARVAM_API_KEY")
    if not api_key:
        raise SystemExit(
            "SARVAM_API_KEY is missing. Add your key to server/.env before running."
        )

    client = SarvamAI(api_subscription_key=api_key)
    response = client.chat.completions_v2(
        model="sarvam-105b-conversations",
        messages=[{"role": "user", "content": "Say hello in one short sentence."}],
    )
    print(response.choices[0].message.content)


if __name__ == "__main__":
    main()
