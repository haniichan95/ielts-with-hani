"use strict";

/* =============== STATIC REFERENCE DATA & DEFAULTS =============== */

window.HANI_DATA = {
  DEFAULT_BANDS: [
    { skill: "Listening", now: 6.5, target: 8.5 },
    { skill: "Reading", now: 7.5, target: 8.5 },
    { skill: "Writing", now: 7.0, target: 7.0 },
    { skill: "Speaking", now: 6.5, target: 7.0 }
  ],

  WEEK_DEFS: [
    { key: "listening", name: "Bài Listening", shortName: "Listening", icon: "L", unit: "bài / tuần", unitLabel: "bài", tab: "practice", skill: "Listening", hint: "Đếm bài Listening ghi trong tuần này" },
    { key: "reading", name: "Bài Reading", shortName: "Reading", icon: "R", unit: "bài / tuần", unitLabel: "bài", tab: "practice", skill: "Reading", hint: "Đếm bài Reading ghi trong tuần này" },
    { key: "writing", name: "Bài Writing chấm AI", shortName: "Writing", icon: "W", unit: "bài / tuần", unitLabel: "bài", tab: "writing", hint: "Đếm bài Writing đã chấm trong tuần này" },
    { key: "speaking", name: "Chủ đề Speaking", shortName: "Speaking", icon: "S", unit: "chủ đề / tuần", unitLabel: "topic", tab: "speaking", hint: "Đếm lượt Speaking đánh dấu xong trong tuần này" },
    { key: "vocab", name: "Từ vựng đã thuộc", shortName: "Từ vựng", icon: "V", unit: "từ / tuần", unitLabel: "từ", tab: "vocab", hint: "Đếm từ đánh dấu đã thuộc trong Flashcard tuần này + từ Forum Flash" }
  ],

  DAILY_DEFS: [
    { key: "minutes", name: "Thời gian học", unit: "phút / ngày", max: 600 },
    { key: "sections", name: "Section / passage luyện", unit: "phần / ngày", max: 20 },
    { key: "vocabReview", name: "Từ vựng ôn lại", unit: "từ / ngày", max: 200 }
  ],

  Q_TYPES: {
    Listening: [
      "Form / Note completion", "Table completion", "Sentence completion",
      "Summary completion", "Multiple choice", "Matching",
      "Map / Plan labelling", "Diagram labelling", "Short answer"
    ],
    Reading: [
      "True / False / Not Given", "Yes / No / Not Given", "Multiple choice",
      "Matching headings", "Matching information", "Matching features",
      "Sentence completion", "Summary completion", "Table / Flow-chart completion",
      "Diagram labelling", "Short answer"
    ]
  },

  ERRORS: {
    Listening: [
      "Spelling / chính tả", "Số ít – số nhiều", "Lỡ keyword vì nghe nhanh",
      "Bẫy đáp án (distractor)", "Mất tập trung / lạc chỗ", "Không nhận ra paraphrase",
      "Số, ngày, tên riêng", "Vượt giới hạn từ", "Chép đáp án nhầm vị trí",
      "Giọng nói chưa quen", "Map / diagram labelling", "Không kịp đọc trước câu hỏi",
      "Sai từ loại của đáp án"
    ],
    Reading: [
      "Nhầm False và Not Given", "Không nhận ra paraphrase", "Thiếu thời gian",
      "Không biết từ vựng", "Locate sai đoạn (skim / scan)", "Matching headings sai",
      "Bỏ sót từ giới hạn (all, some, only)", "Bẫy distractor", "Spelling / chính tả",
      "Vượt giới hạn từ", "Hiểu sai yêu cầu đề", "Suy luận ngoài văn bản",
      "Đọc lướt khi chọn MCQ"
    ]
  },

  TR_BANK: [
    { vi: "Ùn tắc giao thông vào giờ cao điểm khiến nhiều người đi làm đến muộn.", en: "Traffic congestion during rush hour makes many commuters late for work." },
    { vi: "Chính phủ nên đầu tư nhiều hơn vào giao thông công cộng để giảm khí thải.", en: "The government should invest more in public transport to reduce emissions." },
    { vi: "Sự phát triển của công nghệ đã thay đổi hoàn toàn cách chúng ta học ngoại ngữ.", en: "The development of technology has completely changed the way we learn foreign languages." },
    { vi: "Ô nhiễm môi trường là một trong những thách thức lớn nhất của thế kỷ này.", en: "Environmental pollution is one of the biggest challenges of this century." },
    { vi: "Đọc sách mỗi ngày giúp mở rộng vốn từ vựng một cách tự nhiên.", en: "Reading books every day helps expand your vocabulary in a natural way." }
  ],

  /* Fixed IELTS Writing Rubric (Task 1 & Task 2 official criteria checklists) */
  DEFAULT_FIXED_CRITERIA: {
    "Task 2": [
      {
        code: "TR",
        name: "Task Response",
        points: [
          { id: "t2-tr-1", text: "Trả lời đầy đủ mọi vế của đề bài (không sót câu hỏi phụ).", active: true },
          { id: "t2-tr-2", text: "Lập trường (position) rõ ràng ở mở bài, xuyên suốt thân bài và chốt lại ở kết bài.", active: true },
          { id: "t2-tr-3", text: "Ý chính được phát triển sâu bằng lập luận logic và ví dụ cụ thể, tránh nêu ý liệt kê.", active: true },
          { id: "t2-tr-4", text: "Độ dài đạt tối thiểu 250 từ (lý tưởng 270–310 từ).", active: true }
        ]
      },
      {
        code: "CC",
        name: "Coherence and Cohesion",
        points: [
          { id: "t2-cc-1", text: "Bố cục 4 đoạn rõ ràng; mỗi thân bài xoay quanh 1 central topic duy nhất.", active: true },
          { id: "t2-cc-2", text: "Câu chủ đề (topic sentence) mở đầu mỗi đoạn thân bài mạch lạc.", active: true },
          { id: "t2-cc-3", text: "Từ nối đa dạng, tự nhiên — không lạm dụng Firstly/Secondly/Moreover ở mọi câu.", active: true },
          { id: "t2-cc-4", text: "Dùng phép quy chiếu (this, these, such, it, they) chính xác để liên kết câu.", active: true }
        ]
      },
      {
        code: "LR",
        name: "Lexical Resource",
        points: [
          { id: "t2-lr-1", text: "Paraphrase đề bài tự nhiên, không lặp lại nguyên cụm từ khóa quá nhiều lần.", active: true },
          { id: "t2-lr-2", text: "Sử dụng collocations học thuật chính xác theo ngữ cảnh (tránh ghép từ gượng ép).", active: true },
          { id: "t2-lr-3", text: "Văn phong trang trọng (formal), tránh từ viết tắt (don't/can't) và từ khẩu ngữ.", active: true },
          { id: "t2-lr-4", text: "Chính tả và dạng từ (noun/verb/adj/adv) chính xác.", active: true }
        ]
      },
      {
        code: "GRA",
        name: "Grammatical Range and Accuracy",
        points: [
          { id: "t2-gra-1", text: "Kết hợp linh hoạt câu đơn, câu ghép và câu phức (quan hệ, điều kiện, nhượng bộ, bị động).", active: true },
          { id: "t2-gra-2", text: "Kiểm soát tốt mạo từ (a/an/the), danh từ đếm được số ít/số nhiều và hòa hợp chủ-vị.", active: true },
          { id: "t2-gra-3", text: "Không mắc lỗi run-on sentences (nối 2 mệnh đề độc lập bằng dấu phẩy) hoặc câu cụt.", active: true },
          { id: "t2-gra-4", text: "Dùng thì động từ và dấu câu chính xác.", active: true }
        ]
      }
    ],
    "Task 1": [
      {
        code: "TA",
        name: "Task Achievement",
        points: [
          { id: "t1-ta-1", text: "Có đoạn Overview nêu rõ 2–3 xu hướng/điểm nổi bật nhất (không đưa số liệu chi tiết vào Overview).", active: true },
          { id: "t1-ta-2", text: "Chọn lọc và so sánh số liệu tiêu biểu (cao nhất, thấp nhất, thay đổi mạnh nhất), không liệt kê máy móc.", active: true },
          { id: "t1-ta-3", text: "Mô tả đúng dữ liệu/quy trình/bản đồ, tuyệt đối không suy diễn nguyên nhân ngoài biểu đồ.", active: true },
          { id: "t1-ta-4", text: "Độ dài đạt tối thiểu 150 từ (lý tưởng 165–190 từ).", active: true }
        ]
      },
      {
        code: "CC",
        name: "Coherence and Cohesion",
        points: [
          { id: "t1-cc-1", text: "Nhóm dữ liệu thông minh thành 2 đoạn Body theo logic thời gian hoặc hạng mục.", active: true },
          { id: "t1-cc-2", text: "Chuyển tiếp mượt mà giữa các số liệu và đoạn (In contrast, Meanwhile, Turning to...).", active: true },
          { id: "t1-cc-3", text: "Dùng từ thay thế/quy chiếu rõ ràng (the former, the latter, this figure, respectively).", active: true }
        ]
      },
      {
        code: "LR",
        name: "Lexical Resource",
        points: [
          { id: "t1-lr-1", text: "Đa dạng động từ/danh từ/trạng từ mô tả xu hướng (increase/surge/plateau) và mức độ.", active: true },
          { id: "t1-lr-2", text: "Diễn đạt tỷ lệ, số lượng linh hoạt (a fifth, roughly a quarter, threefold, account for).", active: true },
          { id: "t1-lr-3", text: "Không lặp cụm 'the percentage of' hay 'the number of' liên tục.", active: true }
        ]
      },
      {
        code: "GRA",
        name: "Grammatical Range and Accuracy",
        points: [
          { id: "t1-gra-1", text: "Chia đúng thì quá khứ / hiện tại / tương lai theo mốc thời gian của biểu đồ.", active: true },
          { id: "t1-gra-2", text: "Đa dạng cấu trúc so sánh (hơn, nhất, gấp đôi, whereas/while, followed by, compared to).", active: true },
          { id: "t1-gra-3", text: "Dùng chính xác giới từ đi với số liệu (rise by vs. rise to, at 20%, from...to...).", active: true }
        ]
      }
    ]
  },

  /* Optional starter suggestions the user can import with 1 click if desired */
  SAMPLE_TEACHER_FEEDBACK: [
    {
      title: "Hay thiếu mạo từ (a/an/the) trước danh từ đếm được số ít",
      criterion: "GRA",
      priority: "high",
      taskScope: "both",
      example: "VD: 'Government should solve problem' → 'The government should solve this problem'",
      active: true
    },
    {
      title: "Lạm dụng từ nối đầu câu (Firstly, Secondly, Moreover, In conclusion)",
      criterion: "CC",
      priority: "high",
      taskScope: "Task 2",
      example: "Nên thay bằng referencing hoặc cấu trúc câu nối tự nhiên hơn.",
      active: true
    },
    {
      title: "Ý thân bài còn chung chung, thiếu giải thích nguyên nhân - hệ quả",
      criterion: "TR/TA",
      priority: "high",
      taskScope: "Task 2",
      example: "Mỗi luận điểm cần đủ: Topic -> Explain (Why/How) -> Example/Result.",
      active: true
    },
    {
      title: "Sửa lỗi lặp từ khóa của đề bài (paraphrase chưa linh hoạt)",
      criterion: "LR",
      priority: "normal",
      taskScope: "both",
      example: "Đổi dạng từ hoặc dùng cụm đồng nghĩa học thuật phù hợp ngữ cảnh.",
      active: true
    },
    {
      title: "Overview Task 1 bị thiếu so sánh nhóm cao nhất / thấp nhất",
      criterion: "TR/TA",
      priority: "high",
      taskScope: "Task 1",
      example: "Overview cần nêu xu hướng chính VÀ đối tượng nổi bật nhất.",
      active: true
    }
  ],

  DEFAULT_TEACHER_STYLE: {
    enabled: true,
    general: "",
    task1: "",
    task2: "",
    examples: ""
  },

  /* Distilled from 30 graded essays & teacher comments (Task 1 & Task 2) */
  COURSE_TEACHER_PRESET: {
    teacherStyle: {
      enabled: true,
      general:
        "- Chấm thẳng thắn, soi sâu logic từng câu và tính chính xác của dữ liệu/lập luận.\n" +
        "- Sửa văn phong tự nhiên chuẩn bản xứ: KHÔNG lạm dụng synonyms gượng ép cho từ đã chuẩn (như population, tên category Task 1); ưu tiên dùng referencing (this, that, those, it, they, both, neither, the former, the latter) để tránh lặp.\n" +
        "- Bắt chặt lỗi Run-on sentence (hai mệnh đề độc lập chỉ tách bằng dấu phẩy hoặc đứng rời không liên từ) và chuỗi câu đơn rời rạc như văn nói — hướng dẫn ghép thành câu nhân-quả, điều kiện hoặc dùng present participle clause (, V-ing) chỉ hệ quả.\n" +
        "- Chỉ dùng ngôi thứ 3 khách quan (tránh we, you, our), không viết tắt (doesn't), không dùng etc., dấu ba chấm, dấu hai chấm liệt kê trong câu, và dùng dấu chấm thập phân (1.6 thay cho 1,6).",
      task1:
        "- Static charts (Bar/Pie/Table): Overview soi 2 chiều — (1) mẫu hình chung giữa các nhóm (dùng 'most... except..., which saw a reverse pattern'), (2) đối tượng cao nhất mỗi nhóm. Chia Body bám sát logic Overview; tuyệt đối không lặp 1 category ở cả 2 Body; báo cáo từ cao xuống thấp; bài nhiều số liệu bắt buộc gộp các số xấp xỉ nhau (around a fifth, roughly 2%).\n" +
        "- Dynamic charts (Line/Table/Pie): Overview nêu trend mọi đường (xếp riêng nhóm dao động quanh 1 điểm/ổn định thành trend riêng) + cao/thấp nhất. Bỏ qua số liệu giữa nếu đi cùng chiều liên tục (1->2->3 chỉ viết 1->3), chỉ nêu số giữa khi đổi tốc độ/hướng hoặc có giao cắt/đỉnh; không bao giờ thiếu điểm đầu/cuối. Trạng từ tăng/giảm đứng sau động từ. Future charts dùng cấu trúc dự đoán (expected/anticipated/projected/forecasted to...) và không gộp thì quá khứ-tương lai trong 1 mệnh đề.\n" +
        "- Maps: Có la bàn bắt buộc dùng hướng la bàn (north/south/northeast/westward — không viết hoa); không có la bàn dùng top/bottom/left/right. Tả hệ thống đường/mốc chính trước để người đọc hình dung bản đồ rồi đi tuần tự từng khu vực, gom thay đổi liên quan thành 1 mạch, không suy diễn ngoài hình.\n" +
        "- Process: Dùng bị động (không viết câu mệnh lệnh); Overview nêu tổng bước, bước đầu, bước chuyển giao giữa (mục tiêu Body 1) và bước cuối; Topic sentence mỗi Body nêu đầu ra của đoạn.\n" +
        "- Ngôn ngữ số liệu: percentage/proportion/share/number không đứng một mình cụt lủn (dùng '...of [what]' hoặc 'the figure for A'). Dùng chuẩn 'Bộ phận nhỏ + account for / constitute / make up + Tổng lớn'. Dùng 'percentage points' khi nói chênh lệch/tăng giảm %. 'peak' chỉ dùng cho đỉnh ở giữa kỳ; 'rate' là tần suất/tốc độ (không thay %); 'remain' chỉ dùng khi giữ nguyên từ mốc trước.",
      task2:
        "- Cấu trúc theo dạng bài:\n" +
        "  + Agree/Disagree, Outweigh, Pos/Neg: Ưu tiên mô hình Concession 3 Body — đứng nghiêng hẳn về 1 phía (predominantly/mostly agree, far outweigh, overall beneficial/detrimental): Body 1 (Idea 1 ủng hộ), Body 2 (Idea 2 ủng hộ), Body 3 (Concession: 1 idea công nhận nhẹ phía ngược lại). Nếu viết strongly agree 2 Body thì mỗi Body gói chặt đúng 1 idea.\n" +
        "  + Discuss Both Views + Opinion: 3 Body + Counter-argument — Body 1 (View không phản bác) -> Body 2 (View sẽ phản bác) -> Body 3 (Personal opinion: phản bác trực tiếp View 2, chỉ ra nó thiếu thực tế hoặc xử lý được); số ideas hai bên cân xứng.\n" +
        "  + 2-Part Questions: Body 1 (2 ideas vế 1) -> Body 2 (2 ideas vế 2; nếu hỏi Pos/Neg thì viết Concession trong Body 2).\n" +
        "- Cấu trúc bên trong mỗi Idea (Topic Sentence -> Point -> Explanation -> Consequence -> Example):\n" +
        "  + Body >= 2 ideas phải có Topic Sentence; Body 1 idea thì câu Point làm Topic Sentence.\n" +
        "  + Câu Point PHẢI nêu thẳng kết luận/tác động/nguyên nhân gốc (Point = Consequence/Reason), KHÔNG nhảy thẳng vào giải thích ở câu đầu.\n" +
        "  + Explanation giải thích từ gốc theo mạch nhân-quả/điều kiện (vì... nên..., khi... thì...), không nói nửa câu chuyện và không mặc định điều chưa chứng minh.\n" +
        "  + Mỗi Idea chỉ tập trung 1 khía cạnh duy nhất. Sau 'For example/For instance,' phải là 1 mệnh đề hoàn chỉnh. Conclusion nhắc lại rõ quan điểm và ideas chính, không kết chung chung.",
      examples:
        "1. [Task 1 Static - Overview & Grouping] Sai: Tách 2 Body theo watching/playing làm 6 môn lặp lại ở cả 2 đoạn, hoặc viết 'except badminton and golf' mà không nói ngược lại -> Sửa: Overview viết '...except badminton and golf, which saw a reverse pattern'; gom Body theo nhóm của Overview, mỗi môn nêu cả 2 số cạnh nhau.\n" +
        "2. [Task 1 % & Chủ ngữ] Sai: 'Gymnastics constituted 20%' / 'proportions were highest' / 'decrease by 10%' (từ 54% xuống 44%) -> Sửa: '20% of females watched gymnastics' / 'the proportion of...' hoặc 'the figure for...' / 'a decrease of 10 percentage points'.\n" +
        "3. [Task 1 Dynamic & Map] Sai: 'remained at 20' (từ 18 lên 20) / 'peaked at 53 in 2020 (năm cuối)' / 'top-right of the map' (có la bàn) -> Sửa: 'slightly edged up to 20' / 'reached the highest point of 53' / tả hệ thống đường chính trước rồi dùng 'in the northeast' (không viết hoa).\n" +
        "4. [Task 2 Point vs Explanation] Sai: Mở đoạn bằng 'Nowadays, the competitive labour market is a concern...' (nhảy thẳng vào giải thích) hoặc 'The elderly have the right to spend money...' (lạc khỏi lợi/hại) -> Sửa: Câu Point chốt thẳng lý do/lợi/hại ('The primary reason is parents' desire for their children to secure better careers'), rồi Explanation mới giải thích thị trường cạnh tranh.\n" +
        "5. [Run-on & Nối câu] Sai: 'Watching on screens saves money, people do not have to commute, therefore it is good.' / 'For example: losing belongings, etc.' -> Sửa: Ghép chuỗi nhân-quả bằng liên từ/mệnh đề quan hệ/phân từ hiện tại (', leading to...'), sau 'For example,' dùng mệnh đề hoàn chỉnh, bỏ 'etc.' và câu kết vu vơ."
    },
    teacherFeedback: [
      {
        title: "Không viết Run-on sentence hay chuỗi câu đơn rời rạc; nối mạch nhân-quả bằng liên từ hoặc , V-ing",
        criterion: "GRA",
        priority: "high",
        taskScope: "both",
        example: "Hai mệnh đề độc lập không chỉ tách bằng dấu phẩy; không đặt 'therefore' nối 2 vế sau dấu phẩy; dùng ', leading to...' thay 'which' khi chỉ hệ quả cả câu.",
        active: true
      },
      {
        title: "Phân biệt rõ câu Point (chốt kết luận/lợi-hại/căn nguyên) với Explanation; không nói nửa câu chuyện",
        criterion: "TR/TA",
        priority: "high",
        taskScope: "Task 2",
        example: "Point = Reason/Benefit/Harm cuối cùng (VD: muốn con có việc tốt), còn thị trường cạnh tranh là phần Explanation giải thích tại sao; không nhảy cóc suy luận.",
        active: true
      },
      {
        title: "Mỗi Idea chỉ tập trung 1 khía cạnh duy nhất; Body có >= 2 ideas bắt buộc có Topic Sentence",
        criterion: "CC",
        priority: "high",
        taskScope: "Task 2",
        example: "Không gộp 2 ý khác hẳn nhau (VD: chi phí tài chính + nhớ nhà) vào cùng 1 đoạn 1 idea; Body 1 idea thì câu Point kiêm Topic Sentence.",
        active: true
      },
      {
        title: "Đúng cấu trúc dạng bài: Concession 3 Body (Agree/Outweigh/Pos-Neg) hoặc Counter-argument ở Body 3 (Discuss Both Views)",
        criterion: "TR/TA",
        priority: "high",
        taskScope: "Task 2",
        example: "Agree/Outweigh/Pos-Neg: 2 Body ủng hộ + 1 Body công nhận nhẹ; Discuss Both Views: View 1 -> View sẽ phản bác -> Body 3 phản bác trực tiếp View 2.",
        active: true
      },
      {
        title: "Mở bài & Kết bài Task 2 phải nêu rõ quan điểm (bên nào outweigh / agree phần lớn / pos hay neg), không kết vu vơ",
        criterion: "TR/TA",
        priority: "high",
        taskScope: "Task 2",
        example: "Kết bài nhắc lại rõ quan điểm và ý chính, tránh kết kiểu 'worth considering' hay 'nó rất tốt'.",
        active: true
      },
      {
        title: "Sau 'For example / For instance,' phải viết 1 mệnh đề hoàn chỉnh; cấm 'etc.', '...', hai chấm liệt kê",
        criterion: "GRA",
        priority: "high",
        taskScope: "Task 2",
        example: "Sai: 'For example: losing belongings, fainting, etc.' -> Viết thành câu hoàn chỉnh có chủ-vị minh họa đúng Explanation vừa nêu.",
        active: true
      },
      {
        title: "Dùng 'may/might/can' cho giả định thay vì khẳng định 'will'; tránh 'could + potentially' thừa nghĩa",
        criterion: "GRA",
        priority: "normal",
        taskScope: "Task 2",
        example: "Dùng 'children may experience...' để giữ độ khách quan; 'could' đã mang nghĩa 'potentially'.",
        active: true
      },
      {
        title: "Chỉ dùng ngôi thứ 3 (tránh we, you, our); luôn paraphrase good/bad/big/small; tránh nhồi cụm danh từ dài",
        criterion: "LR",
        priority: "normal",
        taskScope: "Task 2",
        example: "Tránh 'the elderly life quality improvement' (quá nhiều danh từ ghép); ưu tiên referencing (this/that/they) thay vì synonym gượng ép.",
        active: true
      },
      {
        title: "Dùng 'which' đúng danh từ thay thế; ưu tiên mệnh đề phân từ hiện tại (, V-ing) để chỉ hệ quả",
        criterion: "GRA",
        priority: "high",
        taskScope: "both",
        example: "Tránh câu có nhiều danh từ rồi dùng 'which' gây mơ hồ; không dùng 'in which' hoặc 'that' thay thế ý ở câu trước.",
        active: true
      },
      {
        title: "Soi kỹ mạo từ (a/an/the), số ít/số nhiều, chia động từ và giới từ (effect on, contribute to, provide sb with)",
        criterion: "GRA",
        priority: "high",
        taskScope: "both",
        example: "Chú ý: 'the USA/UK', 'bacteria' (số nhiều), 'with a lack of' (sai, dùng 'without'), không dùng dấu phẩy thập phân (1,6 -> 1.6).",
        active: true
      },
      {
        title: "Percentage/proportion/share/number không đứng một mình cụt lủn — phải có 'of + đối tượng' hoặc dùng 'the figure for...'",
        criterion: "LR",
        priority: "high",
        taskScope: "Task 1",
        example: "Không viết 'proportions were highest' trống không; viết 'the proportion of female viewers' hoặc 'the figure for tennis'.",
        active: true
      },
      {
        title: "Dùng chuẩn 'Bộ phận nhỏ + account for / constitute / make up + Tổng lớn' (không lấy quốc gia/môn/phương pháp làm chủ ngữ)",
        criterion: "LR",
        priority: "high",
        taskScope: "Task 1",
        example: "Sai: 'Gymnastics constituted 20%' / 'The UK accounted for 7%' -> Đúng: '20% of women watched gymnastics' / 'Nuclear power accounted for...'.",
        active: true
      },
      {
        title: "Task 1 Static: Overview so sánh 2 chiều (giữa các nhóm & cao nhất mỗi nhóm); Body bám sát nhóm Overview, báo cáo cao -> thấp",
        criterion: "TR/TA",
        priority: "high",
        taskScope: "Task 1",
        example: "Overview dùng 'most... except..., which saw a reverse pattern'; không mở Body bằng 'According to the chart'; mỗi đoạn có Topic sentence rõ.",
        active: true
      },
      {
        title: "Bài nhiều số liệu phải biết gộp các số xấp xỉ/gần nhau; không để 1 category lặp lại ở cả 2 đoạn Body",
        criterion: "TR/TA",
        priority: "high",
        taskScope: "Task 1",
        example: "VD: 'Africa, Central Asia, and South East Asia allocated over 80% of water to agriculture' — gộp 3 số liệu vào 1 câu so sánh gọn.",
        active: true
      },
      {
        title: "Dùng 'percentage points' khi nói chênh lệch/tăng giảm %; không dùng 'rate' thay '%' hay 'spectators' cho mọi người xem",
        criterion: "LR",
        priority: "high",
        taskScope: "Task 1",
        example: "Giảm từ 54% xuống 44% là 'a decrease of 10 percentage points'; 'rate' chỉ tốc độ/tần suất.",
        active: true
      },
      {
        title: "Task 1 Dynamic: Bỏ qua số giữa nếu đi cùng chiều liên tục, không thiếu điểm đầu/cuối; xếp nhóm dao động quanh 1 điểm thành trend riêng",
        criterion: "TR/TA",
        priority: "high",
        taskScope: "Task 1",
        example: "1->2->3 chỉ viết 1->3 (trừ khi đổi tốc độ rõ rệt/peak/crossover); nhóm đi ngang/fluctuate quanh 1 điểm tách thành nhóm riêng ở Overview & Body.",
        active: true
      },
      {
        title: "Từ vựng Dynamic: Trạng từ đứng sau động từ; 'peak' chỉ dùng ở giữa kỳ; 'remain' chỉ dùng khi giữ nguyên từ mốc trước",
        criterion: "GRA",
        priority: "normal",
        taskScope: "Task 1",
        example: "Viết 'increased gradually' (không 'gradually increased'); không dùng 'peak' ở năm đầu/cuối; không viết 'remained at 20' khi năm trước là 18.",
        active: true
      },
      {
        title: "Task 1 Future: Bắt buộc dùng cấu trúc dự đoán (expected/projected/forecasted to...); không gộp quá khứ và tương lai chung 1 mệnh đề",
        criterion: "GRA",
        priority: "high",
        taskScope: "Task 1",
        example: "Tách riêng câu quá khứ với câu dự đoán tương lai; tránh 'next 50 years' tính từ hiện tại.",
        active: true
      },
      {
        title: "Task 1 Map: Tả hệ thống đường/mốc chính trước rồi đi tuần tự từng khu; dùng hướng la bàn (không viết hoa) hoặc top/bottom/left/right",
        criterion: "CC",
        priority: "high",
        taskScope: "Task 1",
        example: "Có la bàn viết 'in the northeast' (không viết hoa); không có la bàn viết 'top/bottom/left/right'; gom thay đổi liên quan (A chuyển đi để B thay vào) và không suy diễn ngoài hình.",
        active: true
      },
      {
        title: "Task 1 Process: Dùng câu bị động (không viết câu mệnh lệnh); Overview & Topic sentence mỗi Body nêu đầu ra của từng giai đoạn",
        criterion: "TR/TA",
        priority: "high",
        taskScope: "Task 1",
        example: "Không viết 'use the saw to cut'; viết 'wood is sawed...'; phân biệt chính xác vật liệu/bộ phận nào đã tách bỏ ở bước trước.",
        active: true
      }
    ]
  }
};
