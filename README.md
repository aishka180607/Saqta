<div align="center">

<img src="banner.png" alt="Saqta: free cervical cancer screening, on time, for women in Kazakhstan" width="100%">

<br><br>

![Python](https://img.shields.io/badge/Python-3-A9456F?style=for-the-badge&logo=python&logoColor=white)
![XGBoost](https://img.shields.io/badge/XGBoost-SHAP-A9456F?style=for-the-badge)
![FastAPI](https://img.shields.io/badge/FastAPI-server-A9456F?style=for-the-badge&logo=fastapi&logoColor=white)
![React Native](https://img.shields.io/badge/React_Native-Expo-A9456F?style=for-the-badge&logo=react&logoColor=white)
![Qwen2.5](https://img.shields.io/badge/Qwen2.5--3B-QLoRA-A9456F?style=for-the-badge)

**[How it works](#how-it-works)** · **[Results](#results)** · **[Architecture](#architecture)** · **[How to run](#how-to-run)** · **[Limitations](#limitations)**

Final project for the Machine Learning course, Kazakh-British Technical University (KBTU), 2026

**Team:** Aitkali Aisha, Bashar Darya

</div>

---

A Pap test is free in Kazakhstan for women aged 30 to 74, once every four years. Many women miss it because they do not know that it is due. **Saqta** asks a short anonymous survey and gives one clear next step.

> [!IMPORTANT]
> Saqta is a student prototype. It does not diagnose, does not predict cancer and does not replace a doctor. A low estimated risk never cancels scheduled screening.

## How it works

<div align="center">
<img src="screens.png" alt="App screens: welcome, survey, result and diary" width="100%">
</div>

<br>

The result is one of four colors. The rules are checked from top to bottom, and the first match wins.

| | Color | When it appears | What to do |
|:---:|---|---|---|
| 🔴 | **Red** | Abnormal smear, or warning symptoms on 2 different days within 30 days | See a gynecologist |
| 🟠 | **Orange** | Risk in the top 20% and no screening for 4+ years or never | Book now |
| 🟡 | **Yellow** | Screening is due this year or was missed | Get screened |
| 🟢 | **Green** | Everything else | Wait for the next date |

> [!NOTE]
> The rules are always above the model. The screening date comes from the national schedule, so a model error cannot cancel a screening.

## Results

<div align="center">

| 0.680 | 4.3× | 0.575 | 36 / 43 |
|:---:|:---:|:---:|:---:|
| ROC-AUC on the US test set | more HPV in the top 20% by risk than in the bottom 20% | ROC-AUC on 758 women from Kazakhstan | test questions passed by the assistant |

</div>

We compared three models with 5-fold cross-validation and took XGBoost:

| Model | ROC-AUC |
|---|:---:|
| Logistic regression | 0.655 |
| Random Forest | 0.691 |
| **XGBoost** | **0.691** |

**The data already shows a signal.** Share of women with high-risk HPV in NHANES 2007-2016 (9,348 women aged 18-59, average 23%):

<img src="data.png" alt="HPV by age, smoking and number of partners" width="100%">

**On US data the probabilities are close to reality,** but at age 40-49 the model is almost random:

<img src="results-us.png" alt="Calibration, ROC-AUC by age, precision, recall and F1 on the US test set" width="100%">

**In Kazakhstan the same model is weaker** and predicts 22% instead of the real 39%. The screening date does not depend on the model, it is set by the rules:

<img src="results-kazakhstan.png" alt="Calibration, ROC-AUC and HPV rate on 758 women from Kazakhstan" width="100%">

<details>
<summary><b>More about the assistant</b></summary>

<br>

- Qwen2.5-3B-Instruct, fine-tuned with QLoRA on 1,070 examples (2 epochs, 41 minutes on a free T4 GPU).
- It passed 34 of 43 test questions at first and 36 after more Kazakh examples were added.
- With fixed answers about the screening schedule it passes 39. These answers were written after seeing the test, so 39 is not an independent estimate.
- It refuses to diagnose and refuses off-topic questions. Some answers in Kazakh are still unclear or wrong.

</details>

## Architecture

```mermaid
flowchart LR
    subgraph PHONE["📱 Phone: React Native, SQLite"]
        S["Survey<br/>8 questions"]
        D["Diary<br/>cycle and symptoms"]
        Q["Chat question"]
        R["Result<br/>color, 3 factors, year"]
        A["Answer"]
    end
    subgraph SERVER["💻 Server: FastAPI, stores nothing"]
        P["/predict<br/>XGBoost and SHAP"]
        E["Rule engine<br/>national schedule"]
        C["/chat<br/>safety check, search"]
        L["Qwen2.5-3B<br/>GGUF, 1.8 GB"]
    end
    S --> P --> E --> R
    D -- "dates only" --> E
    Q --> C --> L --> A
    C -- "fixed answer" --> A

    classDef ml fill:#A9456F,stroke:#542B3C,color:#FFFFFF
    classDef box fill:#F5E4E9,stroke:#A9456F,color:#343034
    class P,L ml
    class S,D,Q,R,A,E,C box
```

<details>
<summary><b>Repository structure</b></summary>

<br>

```
saqta_risk_model.ipynb        Risk model: from raw data to validation on Kazakhstan data
saqta_qlora.ipynb             Fine-tuning of the assistant (needs a T4 GPU)

saqta/                        Server and training
├── requirements.txt          Python packages
├── ml/                       Training scripts, data and plots
│   └── 4_nhis_research.py    First idea (predicting cancer itself), a negative result
├── assistant/                Training examples for the assistant
└── app/
    ├── main.py               API: /health, /predict, /chat
    ├── risk.py               HPV probability and three main factors
    ├── rules.py              Screening schedule and color
    ├── assistant.py          Search and language model
    ├── fixed_answers.py      Fixed answers: warning symptoms and schedule
    ├── language.py           Russian or Kazakh question
    └── knowledge_base.jsonl  Checked texts in Russian and Kazakh

saqta-app/                    Mobile app (React Native, Expo)
└── src/
    ├── screens/              App screens
    ├── i18n.js               All texts in two languages
    └── db.js                 Local database on the phone

docs/schema.excalidraw        Editable diagram of the system
*.png                         Pictures for this README
```

</details>

## How to run

To see only the machine learning part, step 1 is enough.

<details open>
<summary><b>1. Risk model notebook</b></summary>

<br>

1. Open `saqta_risk_model.ipynb` in [Google Colab](https://colab.research.google.com).
2. Upload `nhanes.zip` and `combined soc_gen.dta` (both are in `saqta/ml`) to the Colab files panel. Do not rename them.
3. Choose **Runtime → Run all**.

</details>

<details>
<summary><b>2. Assistant notebook</b></summary>

<br>

1. Open `saqta_qlora.ipynb` in Google Colab.
2. Choose **Runtime → Change runtime type → T4 GPU**.
3. Run the cells and upload `qa_train.jsonl` and `qa_val.jsonl` (both are in `saqta/assistant`) when asked.
4. The notebook also converts the model to GGUF (Q4_K_M, 1.8 GB).

The 400 translation pairs are not published, so there are 670 training examples here instead of 1,070, and the result will be a bit different.

</details>

<details>
<summary><b>3. Server</b></summary>

<br>

Needs Python 3. The file `saqta-Q4_K_M.gguf` is too large for GitHub: create it with `saqta_qlora.ipynb` and put it in `saqta/app`. Without it the chat shows texts from the knowledge base, and everything else works.

```bash
cd saqta
pip3 install -r requirements.txt
cd app
python3 test_api.py
python3 -m uvicorn main:app --host 0.0.0.0 --port 8000
```

Check: open http://localhost:8000/health, it should show `"status":"ok"`.

</details>

<details>
<summary><b>4. Mobile app</b></summary>

<br>

Needs Node.js on the computer and the free Expo Go app on the phone. Both must be in the same Wi-Fi network.

```bash
cd saqta-app
npm install
npx expo start
```

1. Scan the QR code with the iPhone camera, or with Expo Go on Android.
2. Find the computer address. On a Mac: `ipconfig getifaddr en0`.
3. In the app open **Profile**, enter `http://<computer-address>:8000` and check the connection.

</details>

## Privacy

- No name, phone number or national ID is asked.
- Answers, the diary and the screening history are stored only on the phone.
- For the calculation the app sends the survey answers, the last screening and the dates of days with warning symptoms, but not the symptoms themselves. The chat also sends the question.
- The server does not save anything.

## Limitations

- The model is trained on US data and underestimates the risk for women from Kazakhstan.
- The Kazakhstan data has no questions about the number of partners or vaccination.
- The training data cover ages 18-59, so estimates for ages 60-74 are extrapolations.
- Some answers of the assistant in Kazakh are unclear or wrong.
- The local demo uses HTTP without encryption. A real product would need HTTPS.
- Booking is not built in: the button opens the Damumed website.

## Data and models

| Source | Used for |
|---|---|
| [NHANES 2007-2016](https://wwwn.cdc.gov/nchs/nhanes/), CDC | Training the risk model |
| [HPV in Kazakhstan](https://doi.org/10.5281/zenodo.4600664), Aimagambetova et al., 2021 | External validation |
| [NHIS 2019 and 2022](https://www.cdc.gov/nchs/nhis/), CDC | First version of the idea |
| [KazParC](https://aclanthology.org/2024.lrec-main.842), Yeshpanov et al., 2024, CC BY 4.0 | Part of the translation pairs |
| [Qwen2.5-3B-Instruct](https://huggingface.co/Qwen/Qwen2.5-3B-Instruct), Qwen Research License | Base model of the assistant |
| [Screening schedule](https://www.gov.kz/situations/331/858), Government of Kazakhstan | Rules |

<div align="center">
<br>
<b>Not a diagnosis, but a clear next step.</b>
</div>
