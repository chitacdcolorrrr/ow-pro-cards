// Algorithmic CAREER cards (222 real pro players across APEX / OWL / OWCS / OWWC and all 5 regions).
// Every CAREER card strictly obeys: edition = "CAREER", ratingSource = "algorithmic", ovr <= 92, stats in [35..92].
// Compact tuple schema:
// [playerId, handle, realName, country, region, era, seasonLabel, teamCode, primaryRole, subRole, heroes, synergies, stats6, liquipediaSlug]
// where primaryRole === "FLEX" specifies explicit eligibleRoles via optional 15th element.

const RAW_CAREER_TUPLES = [
  // =========================================================================
  // APEX ERA CAREER CARDS (30: KR 12, NA 6, EMEA 6, CN 3, APAC 3)
  // =========================================================================
  ["twilight", "Twilight", "Lee Joo-seok", "KR", "KR", "APEX", "2017-2023 Career", "RA", "SUPPORT", "Flex Support", ["ana", "zenyatta", "baptiste"], ["apex-ra-pink"], [93, 92, 90, 92, 91, 91], "Twilight"],
  ["jjanu", "JJANU", "Choi Hyeon-woo", "KR", "KR", "APEX", "2017-2020 Career", "RA", "TANK", "Off Tank", ["dva", "roadhog"], ["apex-ra-pink"], [87, 87, 82, 90, 82, 86], "JJANU"],
  ["stitch", "Stitch", "Lee Chung-hee", "KR", "KR", "APEX", "2017-2020 Career", "RA", "DAMAGE", "Hitscan", ["tracer", "ashe", "cassidy"], ["apex-ra-pink"], [88, 86, 80, 86, 83, 84], "Stitch"],
  ["slime", "SLIME", "Kim Sung-jun", "KR", "KR", "APEX", "2017-2021 Career", "RA", "SUPPORT", "Main Support", ["lucio", "mercy"], ["apex-ra-pink"], [84, 86, 81, 90, 84, 86], "SLIME"],
  ["closer", "Closer", "Jung Won-sik", "KR", "KR", "APEX", "2017-2021 Career", "GCB", "SUPPORT", "Main Support", ["lucio", "mercy", "brigitte"], ["apex-gcb-s4"], [83, 84, 82, 88, 86, 88], "Closer"],
  ["woohyal", "WooHyaL", "Sung Seung-hyun", "KR", "KR", "APEX", "2017-2020 Career", "GCB", "TANK", "Off Tank", ["dva", "zarya"], ["apex-gcb-s4"], [80, 80, 77, 84, 78, 84], "WooHyaL"],
  ["hooreg", "Hooreg", "Lee Dong-eun", "KR", "KR", "APEX", "2017-2019 Career", "GCB", "DAMAGE", "Hitscan", ["soldier-76", "widowmaker"], ["apex-gcb-s4"], [77, 76, 74, 80, 72, 82], "Hooreg"],
  ["hagopeun", "HaGoPeun", "Jo Hyeon-woo", "KR", "KR", "APEX", "2017-2020 Career", "GCB", "SUPPORT", "Flex Support", ["zenyatta", "ana"], ["apex-gcb-s4"], [76, 75, 74, 78, 76, 80], "HaGoPeun"],
  ["fissure", "Fissure", "Baek Chan-hyung", "KR", "KR", "APEX", "2017-2020 Career", "KDP", "TANK", "Main Tank", ["winston", "reinhardt"], [], [87, 89, 82, 82, 78, 83], "Fissure"],
  ["wakawaka", "wakawaka", "An Jee-ho", "KR", "KR", "APEX", "2016-2017 Career", "KDP", "SUPPORT", "Main Support", ["lucio", "mercy"], [], [68, 67, 65, 72, 62, 68], "Wakawaka"],
  ["janus", "Janus", "Song Jun-hwa", "KR", "KR", "APEX", "2016-2019 Career", "LW", "TANK", "Main Tank", ["winston", "reinhardt"], [], [74, 73, 72, 75, 74, 74], "Janus"],
  ["gambler", "Gambler", "Heo Jin-woo", "KR", "KR", "APEX", "2016-2018 Career", "LW", "SUPPORT", "Main Support", ["mercy", "lucio"], [], [66, 65, 64, 70, 62, 66], "Gambler"],

  ["chipshajen", "chipshajen", "Sebastian Widlund", "SE", "EMEA", "APEX", "2016-2018 Career", "NV", "SUPPORT", "Flex Support", ["ana", "zenyatta", "mercy"], ["apex-nv-s1"], [82, 82, 79, 85, 76, 86], "Chipshajen"],
  ["cocco", "cocco", "Christian Jonsson", "SE", "EMEA", "APEX", "2016-2018 Career", "NV", "TANK", "Main Tank", ["reinhardt", "winston"], ["apex-nv-s1"], [77, 78, 74, 83, 75, 84], "Cocco"],
  ["internethulk", "INTERNETHULK", "Dennis Hawelka", "DE", "EMEA", "APEX", "2016-2017 Career", "NV", "FLEX", "Main Support", ["lucio", "winston", "symmetra"], ["apex-nv-s1"], [73, 82, 84, 89, 72, 86], "INTERNETHULK", ["SUPPORT", "TANK"]],
  ["tviq", "TviQ", "Kevin Lindström", "SE", "EMEA", "APEX", "2016-2019 Career", "MSF", "DAMAGE", "Flex DPS", ["genji", "pharah", "hanzo"], [], [79, 78, 86, 76, 78, 78], "TviQ"],
  ["unkoe", "uNKOE", "Benjamin Chevasson", "FR", "EMEA", "APEX", "2016-2020 Career", "RGE", "SUPPORT", "Flex Support", ["zenyatta", "ana"], [], [82, 80, 77, 81, 80, 79], "UNKOE"],
  ["winz", "winz", "Michaël Bignet", "FR", "EMEA", "APEX", "2016-2017 Career", "RGE", "SUPPORT", "Main Support", ["lucio", "zarya"], [], [67, 68, 66, 72, 64, 72], "Winz"],

  ["harbleu", "harbleu", "Anthony Ballo", "US", "NA", "APEX", "2016-2020 Career", "NV", "TANK", "Off Tank", ["roadhog", "zarya", "wrecking-ball"], [], [76, 75, 73, 71, 76, 66], "Harbleu"],
  ["roolf", "Roolf", "Randal Stark", "CA", "NA", "APEX", "2016-2021 Career", "NV", "SUPPORT", "Flex Support", ["zenyatta", "ana"], [], [73, 72, 72, 76, 79, 70], "Roolf"],
  ["clockwork", "Clockwork", "Matthew Dias", "US", "NA", "APEX", "2016-2018 Career", "HOU", "DAMAGE", "Hitscan", ["tracer", "cassidy"], [], [68, 65, 64, 66, 64, 62], "Clockwork"],
  ["dummy", "dummy", "Tim Olson", "US", "NA", "APEX", "2016-2017 Career", "NV", "SUPPORT", "Flex Support", ["ana", "zenyatta"], [], [65, 64, 62, 66, 60, 60], "Dummy"],
  ["mesr", "MESR", "Adam De La Torre", "US", "NA", "APEX", "2016-2017 Career", "NV", "TANK", "Main Tank", ["reinhardt", "winston"], [], [64, 64, 61, 68, 60, 62], "MESR"],
  ["jake", "JAKE", "Jacob Lyon", "US", "NA", "APEX", "2016-2021 Career", "HOU", "FLEX", "Flex DPS", ["junkrat", "pharah", "brigitte"], [], [79, 84, 85, 86, 84, 78], "JAKE", ["DAMAGE", "SUPPORT"]],

  ["lateyoung", "LateYoung", "Ma Tianbin", "CN", "CN", "APEX", "2017-2021 Career", "MY", "TANK", "Off Tank", ["zarya", "dva"], [], [77, 78, 75, 82, 81, 78], "LateYoung"],
  ["zhufanjun", "zhufanjun", "Zhu Fanjun", "CN", "CN", "APEX", "2017-2018 Career", "MY", "SUPPORT", "Flex Support", ["ana", "zenyatta"], [], [72, 71, 69, 75, 66, 72], "Zhufanjun"],
  ["yangxiaolong", "YangXiaoLong", "Zhang Zhihao", "CN", "CN", "APEX", "2017-2019 Career", "MY", "DAMAGE", "Hitscan", ["cassidy", "soldier-76"], [], [69, 68, 65, 68, 64, 66], "YangXiaoLong"],

  ["baconjack", "Baconjack", "Lo Tzu-heng", "TW", "APAC", "APEX", "2016-2020 Career", "FW", "DAMAGE", "Hitscan", ["tracer", "widowmaker"], [], [76, 75, 72, 75, 76, 73], "Baconjack"],
  ["zonda", "Zonda", "Lyu Yi-ruei", "TW", "APAC", "APEX", "2016-2018 Career", "FW", "DAMAGE", "Hitscan", ["cassidy", "widowmaker"], [], [68, 67, 65, 68, 64, 66], "Zonda"],
  ["kmomo", "KMoMo", "Hsu Mao-chun", "TW", "APAC", "APEX", "2016-2018 Career", "FW", "TANK", "Main Tank", ["winston", "reinhardt"], [], [63, 63, 60, 66, 62, 63], "KMoMo"],

  // =========================================================================
  // OWL ERA CAREER CARDS (92: KR 32, NA 22, EMEA 18, CN 11, APAC 9)
  // =========================================================================
  // KR (32)
  ["alarm", "Alarm", "Kim Kyeong-bo", "KR", "KR", "OWL", "2020-2021 Career", "PHI", "SUPPORT", "Flex Support", ["ana", "baptiste", "zenyatta"], [], [94, 93, 92, 93, 84, 91], "Alarm"],
  ["mano", "Mano", "Kim Dong-gyu", "KR", "KR", "OWL", "2018-2021 Career", "NYE", "TANK", "Main Tank", ["winston", "reinhardt", "orisa"], ["owl-nyxl-2018"], [88, 89, 87, 92, 89, 89], "Mano"],
  ["meko", "MekO", "Kim Tae-hong", "KR", "KR", "OWL", "2018-2020 Career", "NYE", "TANK", "Off Tank", ["dva", "sigma"], ["owl-nyxl-2018"], [88, 88, 85, 91, 86, 88], "MekO"],
  ["bdosin", "Bdosin", "Choi Seung-tae", "KR", "KR", "OWL", "2018-2020 Career", "LDN", "SUPPORT", "Flex Support", ["zenyatta", "ana", "roadhog"], ["owl-ldn-2018"], [90, 90, 86, 89, 85, 92], "Bdosin"],
  ["diem", "diem", "Bae Min-seong", "KR", "KR", "OWL", "2019-2021 Career", "SHD", "DAMAGE", "Hitscan", ["widowmaker", "ashe", "cassidy"], [], [93, 89, 80, 85, 80, 85], "Diem"],
  ["pelican", "Pelican", "Oh Se-hyun", "KR", "KR", "OWL", "2021-2024 Career", "ATL", "DAMAGE", "Flex DPS", ["echo", "tracer", "mei"], [], [91, 90, 91, 89, 88, 87], "Pelican"],
  ["decay", "Decay", "Jang Gui-un", "KR", "KR", "OWL", "2019-2023 Career", "WAS", "DAMAGE", "Hyperflex", ["tracer", "zarya", "widowmaker"], [], [92, 91, 88, 82, 88, 82], "Decay"],
  ["happy", "Happy", "Lee Jung-woo", "KR", "KR", "OWL", "2019-2024 Career", "HOU", "DAMAGE", "Hitscan", ["widowmaker", "sojourn", "ashe"], [], [91, 88, 82, 86, 90, 85], "Happy"],
  ["libero", "Libero", "Kim Hye-sung", "KR", "KR", "OWL", "2018-2020 Career", "NYE", "DAMAGE", "Flex DPS", ["hanzo", "pharah", "mei"], ["owl-nyxl-2018"], [85, 85, 88, 89, 83, 86], "Libero"],
  ["ark", "ArK", "Hong Yeon-jun", "KR", "KR", "OWL", "2018-2020 Career", "NYE", "SUPPORT", "Main Support", ["mercy", "lucio"], ["owl-nyxl-2018"], [80, 82, 78, 88, 81, 84], "ArK"],
  ["nus", "NUS", "Kim Jong-seok", "KR", "KR", "OWL", "2018-2019 Career", "LDN", "SUPPORT", "Main Support", ["mercy", "lucio"], ["owl-ldn-2018"], [78, 80, 77, 85, 76, 86], "NUS"],
  ["skewed", "skewed", "Kim Min-seok", "KR", "KR", "OWL", "2021-2024 Career", "GLA", "SUPPORT", "Flex Support", ["brigitte", "zenyatta", "ana"], ["owl-gla-2022"], [86, 87, 85, 89, 86, 86], "Skewed"],
  ["fits", "FITS", "Kim Dong-eon", "KR", "KR", "OWL", "2019-2023 Career", "SEO", "DAMAGE", "Hitscan", ["sombra", "ashe", "sojourn"], [], [87, 86, 84, 86, 88, 83], "FITS"],
  ["mn3", "MN3", "Yoon Jae-hee", "KR", "KR", "OWL", "2022-2023 Career", "INF", "DAMAGE", "Hitscan", ["widowmaker", "sojourn", "ashe"], [], [89, 87, 78, 82, 80, 80], "MN3"],
  ["zest", "ZEST", "Kim Hyun-woo", "KR", "KR", "OWL", "2022-2025 Career", "INF", "DAMAGE", "Flex DPS", ["tracer", "genji", "echo"], [], [88, 86, 86, 85, 85, 82], "ZEST"],
  ["mag", "MAG", "Kim Tae-sung", "KR", "KR", "OWL", "2021-2025 Career", "INF", "TANK", "Main Tank", ["winston", "reinhardt", "ramattra"], [], [84, 83, 83, 83, 86, 78], "MAG"],
  ["cr0ng", "Cr0ng", "Nam Ki-cheol", "KR", "KR", "OWL", "2020-2022 Career", "GZC", "TANK", "Off Tank", ["sigma", "dva"], [], [86, 85, 82, 84, 82, 83], "Cr0ng"],
  ["choisehwan", "Choisehwan", "Choi Se-hwan", "KR", "KR", "OWL", "2021-2024 Career", "GZC", "DAMAGE", "Flex DPS", ["tracer", "genji", "echo"], [], [86, 85, 84, 82, 84, 78], "Choisehwan"],
  ["yaki", "Yaki", "Kim Jun-ki", "KR", "KR", "OWL", "2020-2023 Career", "FLA", "DAMAGE", "Flex DPS", ["tracer", "echo", "genji"], [], [87, 85, 84, 80, 84, 79], "Yaki"],
  ["ir1s", "Ir1s", "Kim Seung-hyun", "KR", "KR", "OWL", "2020-2023 Career", "ATL", "SUPPORT", "Flex Support", ["baptiste", "ana", "zenyatta"], [], [85, 84, 83, 85, 84, 84], "Ir1s"],
  ["creative", "Creative", "Kim Young-wan", "KR", "KR", "OWL", "2020-2024 Career", "SEO", "SUPPORT", "Flex Support", ["ana", "kiriko", "zenyatta"], [], [82, 81, 82, 84, 85, 80], "Creative"],
  ["lastro", "Lastro", "Mun Jung-won", "KR", "KR", "OWL", "2020-2023 Career", "GLA", "SUPPORT", "Flex Support", ["ana", "lucio", "baptiste"], [], [80, 79, 82, 81, 82, 77], "Lastro"],
  ["doha", "Doha", "Kim Dong-ha", "KR", "KR", "OWL", "2020-2022 Career", "DAL", "DAMAGE", "Flex DPS", ["sombra", "mei", "reaper"], [], [82, 83, 86, 87, 81, 86], "Doha"],
  ["architect", "Architect", "Park Min-ho", "KR", "KR", "OWL", "2018-2022 Career", "SFS", "DAMAGE", "Flex DPS", ["genji", "bastion", "pharah"], [], [82, 82, 84, 82, 84, 84], "Architect"],
  ["gangnamjin", "Gangnamjin", "Gang Nam-jin", "KR", "KR", "OWL", "2020-2023 Career", "FLA", "SUPPORT", "Flex Support", ["ana", "zenyatta", "lucio"], [], [78, 77, 78, 79, 81, 76], "Gangnamjin"],
  ["gargoyle", "Gargoyle", "Lee Beom-jun", "KR", "KR", "OWL", "2019-2021 Career", "FLA", "TANK", "Off Tank", ["sigma", "dva"], [], [78, 78, 76, 80, 76, 76], "Gargoyle"],
  ["kalios", "Kalios", "Shin Woo-yeol", "KR", "KR", "OWL", "2018-2023 Career", "BOS", "TANK", "Off Tank", ["zarya", "dva", "sigma"], [], [75, 74, 75, 77, 80, 72], "Kalios"],
  ["sado", "SADO", "Kim Su-min", "KR", "KR", "OWL", "2018-2021 Career", "PHI", "TANK", "Main Tank", ["winston", "reinhardt"], [], [76, 75, 73, 77, 78, 75], "SADO"],
  ["hotba", "HOTBA", "Choi Hong-jun", "KR", "KR", "OWL", "2018-2022 Career", "PHI", "TANK", "Off Tank", ["dva", "zarya", "sigma"], [], [76, 76, 79, 77, 82, 76], "HOTBA"],
  ["bqb", "BQB", "Lee Sang-bum", "KR", "KR", "OWL", "2019-2021 Career", "FLA", "DAMAGE", "Hitscan", ["ashe", "sombra", "cassidy"], [], [75, 74, 73, 75, 75, 73], "BQB"],
  ["nisha", "Nisha", "Jung Il-ha", "KR", "KR", "OWL", "2021-2022 Career", "CDH", "SUPPORT", "Main Support", ["mercy", "brigitte"], [], [68, 67, 65, 72, 66, 67], "Nisha"],
  ["roar", "rOar", "Gye Chang-hoon", "KR", "KR", "OWL", "2019-2020 Career", "GLA", "TANK", "Main Tank", ["winston", "reinhardt"], [], [65, 64, 62, 67, 63, 62], "ROar"],

  // NA (22)
  ["gator", "Gator", "Blake Scott", "US", "NA", "OWL", "2019-2022 Career", "ATL", "TANK", "Main Tank", ["orisa", "reinhardt"], [], [81, 86, 78, 89, 85, 86], "Gator"],
  ["nero", "nero", "Charlie Zwarg", "US", "NA", "OWL", "2019-2022 Career", "SFS", "DAMAGE", "Flex DPS", ["mei", "echo", "pharah"], [], [85, 84, 86, 85, 84, 83], "Nero"],
  ["crimzo", "Crimzo", "William Hernandez", "CA", "NA", "OWL", "2020-2023 Career", "HOU", "SUPPORT", "Flex Support", ["ana", "zenyatta", "baptiste"], [], [84, 83, 83, 85, 86, 80], "Crimzo"],
  ["hydron", "Hydron", "Isaiah Rodriguez", "US", "NA", "OWL", "2022-2024 Career", "TOR", "DAMAGE", "Hitscan", ["sojourn", "widowmaker", "cassidy"], [], [86, 83, 80, 82, 82, 80], "Hydron"],
  ["coluge", "Coluge", "Colin Arai", "US", "NA", "OWL", "2022-2023 Career", "SFS", "TANK", "Off Tank", ["sigma", "dva", "zarya"], [], [85, 85, 85, 86, 80, 86], "Coluge"],
  ["ojee", "Ojee", "Christian Han", "US", "NA", "OWL", "2022-2023 Career", "ATL", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [81, 80, 79, 85, 78, 79], "Ojee"],
  ["aspire", "Aspire", "Luka Rolovic", "US", "NA", "OWL", "2021-2023 Career", "VAN", "DAMAGE", "Hitscan", ["widowmaker", "sojourn", "tracer"], [], [82, 80, 78, 76, 78, 72], "Aspire"],
  ["hydration", "Hydration", "João Pedro Goes Telles", "BR", "NA", "OWL", "2018-2021 Career", "GLA", "FLEX", "Hyperflex", ["pharah", "doomfist", "orisa"], [], [78, 80, 88, 80, 80, 76], "Hydration", ["DAMAGE", "TANK"]],
  ["mirror", "MirroR", "Chris Trịnh", "US", "NA", "OWL", "2020-2023 Career", "GLA", "FLEX", "Hyperflex", ["doomfist", "zarya", "ramattra"], [], [77, 78, 86, 77, 80, 74], "MirroR", ["TANK", "DAMAGE"]],
  ["speedily", "Speedily", "Nicholas Zou", "US", "NA", "OWL", "2022-2023 Career", "TOR", "DAMAGE", "Flex DPS", ["echo", "genji", "pharah"], [], [79, 77, 78, 76, 72, 72], "Speedily"],
  ["dalton", "Dalton", "Dalton Bennyhoff", "US", "NA", "OWL", "2020-2021 Career", "VAN", "DAMAGE", "Hitscan", ["tracer", "cassidy"], [], [74, 72, 72, 72, 72, 66], "Dalton"],
  ["dogman", "Dogman", "Dusttin Bowerman", "US", "NA", "OWL", "2019-2020 Career", "ATL", "SUPPORT", "Flex Support", ["zenyatta", "ana"], [], [73, 76, 72, 77, 73, 72], "Dogman"],
  ["stratus", "Stratus", "Ethan Yankel", "US", "NA", "OWL", "2019-2020 Career", "WAS", "DAMAGE", "Flex DPS", ["mei", "genji", "pharah"], [], [75, 76, 76, 75, 70, 70], "Stratus"],
  ["lep", "Lep", "Alex", "US", "NA", "OWL", "2022-2024 Career", "VAL", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [73, 72, 72, 75, 74, 68], "Lep"],
  ["lukemino", "Lukemino", "Luke", "US", "NA", "OWL", "2022-2024 Career", "VAL", "SUPPORT", "Flex Support", ["ana", "baptiste", "kiriko"], [], [73, 72, 74, 74, 75, 68], "Lukemino"],
  ["lyar", "Lyar", "Kaleb", "US", "NA", "OWL", "2023-2024 Career", "VAL", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [68, 67, 66, 70, 68, 63], "Lyar"],
  ["babybay", "Babybay", "Andrej Francisty", "US", "NA", "OWL", "2018-2020 Career", "ATL", "DAMAGE", "Hitscan", ["widowmaker", "soldier-76"], [], [76, 77, 72, 74, 72, 72], "Babybay"],
  ["muma", "Muma", "Austin Wilmot", "US", "NA", "OWL", "2018-2020 Career", "HOU", "TANK", "Main Tank", ["winston", "reinhardt"], [], [72, 72, 71, 74, 73, 70], "Muma"],
  ["note", "NotE", "Lucas Meissner", "CA", "NA", "OWL", "2018-2020 Career", "BOS", "TANK", "Off Tank", ["dva", "sigma"], [], [75, 74, 72, 78, 76, 74], "NotE"],
  ["bischu", "Bischu", "Aaron Kim", "CA", "NA", "OWL", "2018-2020 Career", "GLA", "TANK", "Off Tank", ["dva", "zarya"], [], [67, 68, 66, 74, 70, 66], "Bischu"],
  ["kellar", "Kellar", "Daniel", "US", "NA", "OWL", "2023 Career", "VAL", "DAMAGE", "Flex DPS", ["tracer", "sombra"], [], [64, 63, 64, 65, 60, 58], "Kellar"],
  ["s9mm", "s9mm", "Samuel Santos", "US", "NA", "OWL", "2022-2023 Career", "SFS", "DAMAGE", "Flex DPS", ["genji", "echo", "mei"], [], [75, 74, 76, 77, 72, 78], "S9mm"],

  // EMEA (18)
  ["masaa", "Masaa", "Petja Kantanen", "FI", "EMEA", "OWL", "2019-2023 Career", "ATL", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [84, 86, 82, 90, 88, 86], "Masaa"],
  ["landon", "Landon", "Landon McGee", "US", "EMEA", "OWL", "2022-2025 Career", "LDN", "SUPPORT", "Flex Support", ["baptiste", "kiriko", "ana"], [], [87, 88, 84, 89, 86, 84], "Landon"],
  ["sparkr", "SparkR", "William Andersson", "SE", "EMEA", "OWL", "2021-2025 Career", "LDN", "DAMAGE", "Hitscan", ["sojourn", "cassidy", "widowmaker"], [], [87, 86, 81, 86, 86, 82], "SparkR"],
  ["backbone", "Backbone", "Jamie O'Neill", "GB", "EMEA", "OWL", "2022-2024 Career", "LDN", "DAMAGE", "Flex DPS", ["mei", "symmetra", "hanzo"], [], [82, 85, 85, 89, 82, 82], "Backbone"],
  ["admiral", "Admiral", "Oliver Vahar", "EE", "EMEA", "OWL", "2022-2025 Career", "LDN", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [82, 83, 81, 87, 84, 81], "Admiral"],
  ["shaz", "Shaz", "Jonas Suovaara", "FI", "EMEA", "OWL", "2018-2020 Career", "GLA", "SUPPORT", "Flex Support", ["zenyatta", "ana", "moira"], [], [82, 82, 80, 86, 82, 80], "Shaz"],
  ["biggoose", "BigGoose", "Benjamin Isohanni", "FI", "EMEA", "OWL", "2018-2020 Career", "GLA", "SUPPORT", "Main Support", ["lucio", "mercy"], [], [80, 81, 78, 86, 82, 80], "BigGoose"],
  ["linkzr", "LiNkzr", "Jiri Masalin", "FI", "EMEA", "OWL", "2018-2021 Career", "HOU", "DAMAGE", "Hitscan", ["widowmaker", "cassidy"], [], [85, 83, 76, 78, 80, 75], "LiNkzr"],
  ["eqo", "Eqo", "Josue Corona", "IL", "EMEA", "OWL", "2018-2021 Career", "PHI", "DAMAGE", "Flex DPS", ["genji", "pharah", "hanzo"], [], [84, 86, 84, 83, 82, 83], "Eqo"],
  ["kaan", "Kaan", "Emir Kaan Okumus", "DE", "EMEA", "OWL", "2021-2022 Career", "PAR", "SUPPORT", "Flex Support", ["baptiste", "ana", "zenyatta"], [], [81, 80, 79, 80, 76, 74], "Kaan"],
  ["vestola", "Vestola", "Ilari Vestola", "FI", "EMEA", "OWL", "2021-2025 Career", "PAR", "TANK", "Off Tank", ["dva", "sigma", "zarya"], [], [81, 80, 82, 83, 85, 78], "Vestola"],
  ["daan", "Daan", "Daniël Scheltema", "NL", "EMEA", "OWL", "2021-2022 Career", "PAR", "TANK", "Main Tank", ["reinhardt", "winston", "orisa"], [], [74, 75, 74, 77, 74, 70], "Daan"],
  ["naga", "Naga", "Nikolai Dereli", "DK", "EMEA", "OWL", "2021-2022 Career", "PAR", "DAMAGE", "Flex DPS", ["pharah", "echo", "mei"], [], [76, 75, 76, 75, 74, 70], "Naga"],
  ["benbest", "BenBest", "Benjamin Dieulafait", "FR", "EMEA", "OWL", "2019-2023 Career", "PAR", "TANK", "Main Tank", ["reinhardt", "orisa"], [], [74, 77, 71, 82, 78, 76], "BenBest"],
  ["kruise", "Kruise", "Harrison Pond", "GB", "EMEA", "OWL", "2019-2020 Career", "PAR", "SUPPORT", "Main Support", ["lucio", "mercy"], [], [72, 74, 72, 77, 74, 71], "Kruise"],
  ["boombox", "Boombox", "Isaac Charles", "GB", "EMEA", "OWL", "2018-2020 Career", "PHI", "SUPPORT", "Flex Support", ["zenyatta", "moira"], [], [73, 72, 70, 76, 74, 75], "Boombox"],
  ["kellex", "Kellex", "Kristian Keller", "DK", "EMEA", "OWL", "2018-2022 Career", "BOS", "SUPPORT", "Main Support", ["mercy", "lucio"], [], [66, 66, 65, 72, 74, 67], "Kellex"],
  ["shax", "Shax", "Johannes Nielsen", "DK", "EMEA", "OWL", "2019-2022 Career", "LDN", "DAMAGE", "Hitscan", ["tracer", "reaper"], [], [78, 76, 72, 74, 76, 70], "Shax"],

  // CN (11)
  ["farway1987", "Farway1987", "Cao Jiale", "CN", "CN", "OWL", "2021-2024 Career", "CDH", "SUPPORT", "Flex Support", ["ana", "baptiste", "zenyatta"], ["owl-cdh-hunters"], [85, 84, 83, 86, 84, 82], "Farway1987"],
  ["eileen", "Eileen", "Ou Yiliang", "CN", "CN", "OWL", "2019-2022 Career", "GZC", "DAMAGE", "Flex DPS", ["genji", "sombra", "doomfist"], [], [84, 84, 86, 83, 83, 82], "Eileen"],
  ["diya", "Diya", "Lu Weida", "CN", "CN", "OWL", "2018-2022 Career", "SHD", "DAMAGE", "Hitscan", ["widowmaker", "cassidy", "sojourn"], [], [84, 84, 78, 79, 86, 76], "Diya"],
  ["molly", "Molly", "He Chengzhi", "CN", "CN", "OWL", "2020-2022 Career", "SHD", "SUPPORT", "Flex Support", ["ana", "zenyatta", "baptiste"], [], [81, 80, 79, 83, 80, 84], "Molly"],
  ["coldest", "Coldest", "Tong Xiaodong", "CN", "CN", "OWL", "2020-2022 Career", "HZS", "SUPPORT", "Flex Support", ["ana", "zenyatta"], [], [76, 75, 74, 77, 75, 72], "Coldest"],
  ["superich", "Superich", "Wu Tong", "CN", "CN", "OWL", "2021-2022 Career", "HZS", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [76, 76, 75, 80, 76, 75], "Superich"],
  ["elsa", "Elsa", "Luo Wenjie", "CN", "CN", "OWL", "2019-2021 Career", "CDH", "TANK", "Off Tank", ["dva", "sigma"], [], [76, 75, 75, 79, 75, 73], "Elsa"],
  ["pineapple", "Pineapple", "Li Zhuo", "CN", "CN", "OWL", "2022-2023 Career", "HZS", "DAMAGE", "Hitscan", ["sojourn", "tracer", "widowmaker"], [], [78, 77, 76, 76, 74, 74], "Pineapple"],
  ["jimmy", "Jimmy", "Lei Yujia", "CN", "CN", "OWL", "2021-2023 Career", "GZC", "DAMAGE", "Hitscan", ["sojourn", "widowmaker", "cassidy"], [], [77, 76, 73, 74, 76, 72], "Jimmy"],
  ["kaneki", "Kaneki", "Liu Nian", "CN", "CN", "OWL", "2021-2022 Career", "CDH", "DAMAGE", "Flex DPS", ["tracer", "sombra"], [], [68, 67, 67, 69, 66, 65], "Kaneki"],
  ["lige", "LiGe", "Jia Chengjie", "CN", "CN", "OWL", "2021-2023 Career", "HZS", "TANK", "Off Tank", ["sigma", "dva"], [], [72, 71, 70, 72, 70, 70], "LiGe"],

  // APAC (9)
  ["colourhex", "Colourhex", "Kelsey Birse", "NZ", "APAC", "OWL", "2019-2021 Career", "BOS", "DAMAGE", "Flex DPS", ["pharah", "echo", "widowmaker"], [], [78, 76, 79, 74, 78, 72], "Colourhex"],
  ["trill", "Trill", "Ashley Powell", "AU", "APAC", "OWL", "2019-2020 Career", "DAL", "TANK", "Main Tank", ["winston", "wrecking-ball"], [], [73, 72, 72, 73, 72, 70], "Trill"],
  ["adam", "Adam", "Adam Soong", "AU", "APAC", "OWL", "2021-2023 Career", "VAL", "TANK", "Off Tank", ["dva", "sigma"], [], [72, 71, 71, 74, 74, 68], "Adam_(Australian_player)"],
  ["ating", "ATing", "Chen Shao-hua", "TW", "APAC", "OWL", "2020 Career", "CDH", "TANK", "Main Tank", ["reinhardt", "winston"], [], [66, 65, 65, 68, 65, 64], "ATing"],
  ["moowe", "Moowe", "Yip Man-to", "HK", "APAC", "OWL", "2019-2021 Career", "HZS", "DAMAGE", "Hitscan", ["widowmaker", "cassidy"], [], [69, 68, 66, 68, 68, 65], "Moowe"],
  ["mangojai", "MangoJai", "Wong Kin-long", "HK", "APAC", "OWL", "2018-2021 Career", "HZS", "SUPPORT", "Flex Support", ["ana", "zenyatta"], [], [66, 65, 65, 68, 68, 64], "MangoJai"],
  ["teetawat", "Teetawat", "Teetawat Teerayosyotin", "TH", "APAC", "OWL", "2018-2022 Career", "DAF", "TANK", "Main Tank", ["winston", "reinhardt"], [], [68, 67, 66, 70, 72, 65], "Teetawat"],
  ["naahmie", "Naahmie", "Liam", "AU", "APAC", "OWL", "2022-2024 Career", "HONE", "DAMAGE", "Hitscan", ["sojourn", "cassidy"], [], [71, 70, 68, 70, 72, 66], "Naahmie"],
  ["cuffa", "Cuffa", "Jacob", "AU", "APAC", "OWL", "2022-2024 Career", "HONE", "TANK", "Main Tank", ["winston", "ramattra"], [], [70, 69, 70, 72, 73, 66], "Cuffa"],

  // =========================================================================
  // OWCS ERA CAREER CARDS (60: KR 20, NA 14, EMEA 13, CN 7, APAC 6)
  // =========================================================================
  // KR (20)
  ["proud", "Proud", "Lee Seung-woo", "KR", "KR", "OWCS", "2024-2026 OWCS", "T1", "DAMAGE", "Hitscan", ["sojourn", "widowmaker", "cassidy"], [], [89, 87, 83, 84, 80, 82], "Proud"],
  ["donghak", "D0NGHAK", "Kim Min-sung", "KR", "KR", "OWCS", "2023-2026 OWCS", "T1", "TANK", "Main Tank", ["wrecking-ball", "winston", "doomfist"], [], [89, 88, 85, 86, 84, 86], "D0NGHAK"],
  ["flora", "Flora", "Lim Young-woo", "KR", "KR", "OWCS", "2021-2025 OWCS", "ZETA", "DAMAGE", "Hitscan", ["sojourn", "sombra", "cassidy"], [], [85, 84, 83, 85, 87, 82], "Flora"],
  ["alphayi", "AlphaYi", "Kim Jun", "KR", "KR", "OWCS", "2022-2025 OWCS", "FTG", "DAMAGE", "Flex DPS", ["genji", "tracer", "echo"], [], [87, 86, 86, 84, 84, 81], "AlphaYi"],
  ["finn", "FiNN", "Oh Se-jin", "KR", "KR", "OWCS", "2022-2025 OWCS", "ZETA", "SUPPORT", "Flex Support", ["ana", "kiriko", "zenyatta"], [], [85, 84, 84, 85, 85, 83], "FiNN"],
  ["bliss", "Bliss", "Kim So-myung", "KR", "KR", "OWCS", "2023-2025 OWCS", "FTG", "SUPPORT", "Main Support", ["lucio", "brigitte", "juno"], [], [82, 82, 82, 86, 82, 80], "Bliss"],
  ["belosrea", "Belosrea", "Hwang Gyu-tae", "KR", "KR", "OWCS", "2022-2025 OWCS", "PKR", "TANK", "Main Tank", ["wrecking-ball", "winston"], [], [79, 78, 77, 79, 80, 74], "Belosrea"],
  ["sp1nt", "SP1NT", "Kim Min-soo", "KR", "KR", "OWCS", "2024-2026 OWCS", "PKR", "DAMAGE", "Flex DPS", ["tracer", "genji"], [], [78, 77, 76, 76, 74, 72], "SP1NT"],
  ["whoru_owcs", "WhoRU", "Lee Seung-joon", "KR", "KR", "OWCS", "2024-2025 OWCS", "WAY", "DAMAGE", "Flex DPS", ["genji", "venture"], [], [85, 84, 78, 82, 88, 84], "WhoRU"],
  ["peppi", "Peppi", "Lee Min-hyuk", "KR", "KR", "OWCS", "2024-2025 OWCS", "PKR", "TANK", "Off Tank", ["dva", "sigma"], [], [75, 74, 74, 76, 74, 70], "Peppi"],
  ["opener", "OPENER", "An Gi-beom", "KR", "KR", "OWCS", "2022-2025 OWCS", "T1", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [77, 76, 76, 81, 80, 74], "OPENER"],
  ["teru", "Teru", "Kim Min-ki", "KR", "KR", "OWCS", "2021-2025 OWCS", "PKR", "FLEX", "Flex Support", ["kiriko", "ana", "mei"], [], [76, 75, 82, 76, 80, 71], "Teru", ["SUPPORT", "DAMAGE"]],
  ["ade", "Ade", "Kim Jun-hyeok", "KR", "KR", "OWCS", "2024-2026 OWCS", "WAY", "DAMAGE", "Hitscan", ["sojourn", "ashe", "freja"], [], [81, 80, 78, 79, 76, 75], "Ade"],
  ["maka", "Maka", "Kim Eun-seok", "KR", "KR", "OWCS", "2024-2026 OWCS", "WAY", "SUPPORT", "Flex Support", ["ana", "kiriko"], [], [75, 74, 74, 77, 74, 71], "Maka"],
  ["leesoomin", "Leesoomin", "Lee Soo-min", "KR", "KR", "OWCS", "2024-2026 OWCS", "WAY", "SUPPORT", "Main Support", ["lucio", "juno"], [], [74, 73, 73, 77, 74, 71], "Leesoomin"],
  ["fixa", "FiXa", "Kwon Yeong-hun", "KR", "KR", "OWCS", "2022-2025 OWCS", "FTG", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [74, 74, 74, 78, 78, 74], "FiXa"],
  ["jasmine", "Jasmine", "Kim Jae-min", "KR", "KR", "OWCS", "2024-2025 OWCS", "PKR", "TANK", "Main Tank", ["winston", "hazard"], [], [68, 67, 68, 70, 66, 63], "Jasmine"],
  ["misin", "Misin", "Kim Min-jun", "KR", "KR", "OWCS", "2024-2025 OWCS", "PKR", "SUPPORT", "Flex Support", ["ana", "baptiste"], [], [65, 64, 65, 67, 64, 60], "Misin"],
  ["topdragon", "TOPDRAGON", "Jeong Hyeon-su", "KR", "KR", "OWCS", "2024-2025 OWCS", "GENG", "DAMAGE", "Flex DPS", ["tracer", "genji"], [], [73, 72, 72, 72, 74, 68], "TOPDRAGON"],
  ["attack", "Attack", "Kim Jun-hwa", "KR", "KR", "OWCS", "2023-2025 OWCS", "WAY", "TANK", "Off Tank", ["dva", "zarya"], [], [69, 68, 69, 71, 68, 65], "Attack"],

  // NA (14)
  ["vega", "Vega", "Ethan", "US", "NA", "OWCS", "2024-2026 OWCS", "SSG", "SUPPORT", "Main Support", ["lucio", "brigitte", "juno"], [], [83, 83, 82, 87, 82, 83], "Vega"],
  ["infekted", "Infekted", "Christian", "US", "NA", "OWCS", "2024-2026 OWCS", "TL", "TANK", "Main Tank", ["winston", "hazard", "ramattra"], [], [84, 84, 84, 85, 80, 82], "Infekted"],
  ["clear", "Clear", "Jake", "US", "NA", "OWCS", "2024-2025 OWCS", "NTMR", "TANK", "Main Tank", ["winston", "orisa", "ramattra"], [], [78, 77, 78, 80, 76, 75], "Clear"],
  ["scissor", "Scissor", "Evan", "US", "NA", "OWCS", "2024-2025 OWCS", "SSG", "DAMAGE", "Flex DPS", ["tracer", "mei", "venture"], [], [79, 78, 79, 80, 76, 76], "Scissor"],
  ["seeker", "Seeker", "Alex Taylor", "CA", "NA", "OWCS", "2023-2026 OWCS", "SSG", "DAMAGE", "Hitscan", ["sojourn", "widowmaker", "ashe"], [], [83, 81, 77, 79, 80, 76], "Seeker"],
  ["pge", "PGE", "Liam", "US", "NA", "OWCS", "2024-2025 OWCS", "NTMR", "DAMAGE", "Hitscan", ["widowmaker", "sojourn"], [], [76, 75, 72, 74, 72, 70], "PGE"],
  ["cjay", "Cjay", "Cameron", "US", "NA", "OWCS", "2023-2025 OWCS", "SSG", "SUPPORT", "Flex Support", ["ana", "baptiste", "kiriko"], [], [77, 76, 77, 79, 77, 73], "Cjay"],
  ["raikker", "Raikker", "Alex", "US", "NA", "OWCS", "2024-2025 OWCS", "NTMR", "TANK", "Main Tank", ["winston", "mauga"], [], [76, 75, 76, 77, 74, 72], "Raikker"],
  ["lethal", "Lethal", "Alperen", "TR", "NA", "OWCS", "2023-2025 OWCS", "M80", "DAMAGE", "Hitscan", ["sojourn", "cassidy"], [], [75, 74, 73, 74, 74, 71], "Lethal"],
  ["cal", "Cal", "Caleb", "US", "NA", "OWCS", "2023-2025 OWCS", "TL", "SUPPORT", "Flex Support", ["ana", "kiriko"], [], [72, 71, 72, 74, 72, 68], "Cal"],
  ["rokkit", "Rokkit", "Jack", "US", "NA", "OWCS", "2024-2025 OWCS", "NTMR", "TANK", "Off Tank", ["dva", "sigma"], [], [68, 67, 68, 70, 66, 64], "Rokkit"],
  ["danny", "Danny", "Daniel", "US", "NA", "OWCS", "2024-2025 OWCS", "M80", "DAMAGE", "Flex DPS", ["tracer", "echo"], [], [66, 65, 66, 67, 64, 62], "Danny"],
  ["squid", "Squid", "Ethan", "US", "NA", "OWCS", "2024-2025 OWCS", "M80", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [64, 63, 64, 67, 63, 60], "Squid"],
  ["rhyno", "rhynO", "Ryan", "US", "NA", "OWCS", "2023-2025 OWCS", "TL", "TANK", "Main Tank", ["reinhardt", "ramattra"], [], [67, 66, 66, 68, 67, 63], "RhynO"],

  // EMEA (13)
  ["jaewoo", "JaeWoo", "Kim Jae-woo", "KR", "EMEA", "OWCS", "2024-2026 OWCS", "VP", "DAMAGE", "Flex DPS", ["tracer", "genji", "venture"], [], [86, 85, 85, 85, 80, 82], "JaeWoo"],
  ["eisgnom", "Eisgnom", "Timo", "DE", "EMEA", "OWCS", "2024-2026 OWCS", "VP", "TANK", "Main Tank", ["winston", "ramattra", "hazard"], [], [83, 83, 83, 85, 80, 80], "Eisgnom"],
  ["galaa", "Galaa", "Alvaro", "ES", "EMEA", "OWCS", "2024-2026 OWCS", "VP", "SUPPORT", "Main Support", ["lucio", "brigitte", "juno"], [], [81, 81, 80, 85, 80, 79], "Galaa"],
  ["khenail", "Khenail", "Khenail", "ES", "EMEA", "OWCS", "2024-2026 OWCS", "AQ", "SUPPORT", "Flex Support", ["ana", "kiriko", "baptiste"], [], [80, 80, 80, 83, 78, 78], "Khenail"],
  ["ziyad", "Ziyad", "Ziyad", "SA", "EMEA", "OWCS", "2024-2026 OWCS", "AQ", "TANK", "Off Tank", ["dva", "zarya", "sigma"], [], [82, 82, 81, 84, 78, 80], "Ziyad"],
  ["slay", "Slay", "Miro", "FI", "EMEA", "OWCS", "2024-2025 OWCS", "ENCE", "SUPPORT", "Flex Support", ["ana", "baptiste"], [], [77, 76, 76, 79, 77, 74], "Slay"],
  ["ghost91", "Ghost91", "Alexander", "DK", "EMEA", "OWCS", "2024-2025 OWCS", "ENCE", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [73, 72, 72, 76, 74, 70], "Ghost91"],
  ["chase", "Chase", "Dmytro", "UA", "EMEA", "OWCS", "2024-2025 OWCS", "ENCE", "TANK", "Main Tank", ["wrecking-ball", "winston"], [], [76, 75, 74, 74, 74, 70], "Chase"],
  ["sauna", "Sauna", "Paavo", "FI", "EMEA", "OWCS", "2023-2025 OWCS", "ENCE", "DAMAGE", "Flex DPS", ["tracer", "echo", "genji"], [], [78, 77, 78, 77, 76, 74], "Sauna"],
  ["skai", "Skai", "Robert", "GB", "EMEA", "OWCS", "2023-2025 OWCS", "GENG", "SUPPORT", "Flex Support", ["ana", "kiriko"], [], [74, 73, 74, 76, 75, 71], "Skai"],
  ["crispy", "Crispy", "Chris", "GB", "EMEA", "OWCS", "2024-2025 OWCS", "GENG", "SUPPORT", "Main Support", ["lucio", "juno"], [], [69, 68, 68, 72, 68, 66], "Crispy"],
  ["xzo", "xzo", "Yazan", "SA", "EMEA", "OWCS", "2024-2025 OWCS", "AQ", "DAMAGE", "Hitscan", ["sojourn", "cassidy"], [], [68, 67, 66, 68, 66, 65], "Xzo"],
  ["alvicates", "Alvicates", "Alvaro", "ES", "EMEA", "OWCS", "2024-2025 OWCS", "VP", "DAMAGE", "Flex DPS", ["echo", "mei"], [], [66, 65, 67, 68, 65, 63], "Alvicates"],

  // CN (7)
  ["xray", "Xray", "Wang Chen", "CN", "CN", "OWCS", "2025 OWCS CN", "WBG", "TANK", "Main Tank", ["winston", "ramattra"], [], [78, 77, 77, 79, 76, 75], "Xray"],
  ["apr1ta", "Apr1ta", "Li Yuanjing", "CN", "CN", "OWCS", "2024-2025 OWCS", "OA", "DAMAGE", "Hitscan", ["tracer", "sojourn"], [], [83, 82, 79, 80, 78, 78], "Apr1ta"],
  ["kama", "Kama", "Chen Wei", "CN", "CN", "OWCS", "2025 OWCS CN", "WBG", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [74, 73, 73, 77, 74, 72], "Kama"],
  ["bilideng", "bilideng", "Lin Hao", "CN", "CN", "OWCS", "2025 OWCS CN", "CC", "TANK", "Off Tank", ["dva", "sigma"], [], [72, 71, 72, 74, 72, 69], "Bilideng"],
  ["seawave", "SeaWave", "Zhou Lin", "CN", "CN", "OWCS", "2025 OWCS CN", "CC", "DAMAGE", "Flex DPS", ["genji", "tracer"], [], [68, 67, 67, 69, 66, 64], "SeaWave"],
  ["mew", "Mew", "Zhang Yu", "CN", "CN", "OWCS", "2025 OWCS CN", "BLG", "SUPPORT", "Flex Support", ["ana", "kiriko"], [], [66, 65, 66, 68, 65, 62], "Mew"],
  ["haoyoqian", "Haoyoqian", "Xu Hao", "CN", "CN", "OWCS", "2025 OWCS CN", "BLG", "TANK", "Main Tank", ["winston", "hazard"], [], [64, 63, 64, 67, 63, 60], "Haoyoqian"],

  // APAC (6)
  ["qki", "qki", "Haruto", "JP", "APAC", "OWCS", "2024-2026 OWCS JP", "VAR", "DAMAGE", "Hitscan", ["sojourn", "cassidy", "widowmaker"], [], [81, 80, 78, 82, 80, 78], "Qki"],
  ["mimoza", "Mimoza", "Mimoza", "JP", "APAC", "OWCS", "2024-2026 OWCS JP", "VAR", "SUPPORT", "Main Support", ["lucio", "brigitte", "juno"], [], [79, 78, 78, 83, 81, 78], "Mimoza"],
  ["qloud", "Qloud", "Qloud", "JP", "APAC", "OWCS", "2024-2026 OWCS JP", "VAR", "SUPPORT", "Flex Support", ["ana", "kiriko", "baptiste"], [], [78, 77, 78, 82, 80, 77], "Qloud"],
  ["hyvision", "HyVision", "HyVision", "TH", "APAC", "OWCS", "2024-2025 OWCS PAC", "DAF", "DAMAGE", "Hitscan", ["sojourn", "widowmaker"], [], [74, 73, 71, 74, 74, 70], "HyVision"],
  ["palee", "PaLee", "PaLee", "TH", "APAC", "OWCS", "2024-2025 OWCS PAC", "DAF", "SUPPORT", "Flex Support", ["ana", "baptiste"], [], [68, 67, 67, 70, 69, 65], "PaLee"],
  ["undersea", "Undersea", "Undersea", "JP", "APAC", "OWCS", "2024-2025 OWCS JP", "INS", "TANK", "Main Tank", ["winston", "ramattra"], [], [65, 64, 65, 68, 66, 62], "Undersea"],

  // =========================================================================
  // OWWC ERA CAREER CARDS (40: KR 8, NA 9, EMEA 10, CN 6, APAC 7)
  // =========================================================================
  // KR (8)
  ["tairong", "TaiRong", "Kim Tae-yeong", "KR", "KR", "OWWC", "2016 OWWC", "KOR", "SUPPORT", "Main Support", ["lucio", "mercy"], [], [72, 74, 72, 82, 74, 82], "TaiRong"],
  ["anamo", "Anamo", "Jung Tae-sung", "KR", "KR", "OWWC", "2018 OWWC", "KOR", "SUPPORT", "Main Support", ["lucio", "mercy"], [], [79, 78, 77, 86, 82, 86], "Anamo"],
  ["arhan", "ArHaN", "Jeong Weon-hyeop", "KR", "KR", "OWWC", "2016 OWWC", "KOR", "DAMAGE", "Flex DPS", ["genji", "tracer"], [], [77, 78, 74, 79, 73, 82], "ArHaN"],
  ["idk", "iDK", "Park Ho-jin", "KR", "KR", "OWWC", "2019 OWWC", "KOR", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [77, 76, 75, 81, 78, 77], "IDK"],
  ["gido", "Gido", "Moon Gi-do", "KR", "KR", "OWWC", "2017-2019 Career", "KOR", "FLEX", "Flex Support", ["zenyatta", "tracer"], [], [74, 75, 76, 76, 74, 78], "Gido", ["SUPPORT", "DAMAGE"]],
  ["ria", "Ria", "Park Sung-wook", "KR", "KR", "OWWC", "2019 OWWC", "KOR", "TANK", "Off Tank", ["dva", "sigma"], [], [74, 74, 72, 78, 73, 74], "Ria"],
  ["jecse", "Jecse", "Lee Seung-soo", "KR", "KR", "OWWC", "2019-2021 Career", "KOR", "SUPPORT", "Main Support", ["lucio", "brigitte"], [], [69, 69, 68, 74, 72, 70], "Jecse"],
  ["kuki", "KuKi", "Kim Dae-kuk", "KR", "KR", "OWWC", "2018 OWWC", "KOR", "TANK", "Main Tank", ["winston", "orisa"], [], [66, 65, 65, 70, 68, 66], "KuKi"],

  // NA (9)
  ["agilities", "Agilities", "Brady Girardi", "CA", "NA", "OWWC", "2017-2019 OWWC", "CAN", "DAMAGE", "Flex DPS", ["genji", "pharah", "doomfist"], [], [80, 82, 80, 80, 80, 79], "Agilities"],
  ["mangachu", "Mangachu", "Liam Campbell", "CA", "NA", "OWWC", "2017-2019 OWWC", "CAN", "DAMAGE", "Flex DPS", ["pharah", "torbjorn", "hanzo"], [], [75, 76, 80, 77, 78, 76], "Mangachu"],
  ["bani", "Bani", "Christopher Benell", "CA", "NA", "OWWC", "2017-2019 OWWC", "CAN", "SUPPORT", "Main Support", ["mercy", "lucio"], [], [70, 71, 70, 76, 73, 74], "Bani"],
  ["joemeister", "Joemeister", "Joe Gramano", "CA", "NA", "OWWC", "2017 OWWC", "CAN", "SUPPORT", "Main Support", ["lucio", "mercy"], [], [64, 65, 63, 70, 65, 70], "Joemeister"],
  ["zachareee", "ZachaREEE", "Zachary Lombardo", "US", "NA", "OWWC", "2018 OWWC", "USA", "DAMAGE", "Flex DPS", ["mei", "brigitte", "tracer"], [], [71, 70, 73, 74, 70, 70], "ZachaREEE"],
  ["coolmatt", "coolmatt", "Matt Iorio", "US", "NA", "OWWC", "2017 OWWC", "USA", "TANK", "Off Tank", ["dva", "zarya"], [], [72, 73, 70, 77, 71, 71], "Coolmatt"],
  ["sleepy", "sleepy", "Nikola Andrews", "US", "NA", "OWWC", "2017-2019 Career", "USA", "SUPPORT", "Flex Support", ["zenyatta", "ana"], [], [68, 68, 66, 71, 68, 66], "Sleepy"],
  ["fctfctn", "FCTFCTN", "Russell Campbell", "US", "NA", "OWWC", "2017 OWWC", "USA", "TANK", "Main Tank", ["reinhardt", "winston"], [], [66, 66, 64, 71, 68, 66], "FCTFCTN"],
  ["gods", "Gods", "Daniel Graeser", "US", "NA", "OWWC", "2016 OWWC", "USA", "FLEX", "Off Tank", ["roadhog", "dva", "widowmaker"], [], [64, 64, 68, 66, 64, 63], "Gods", ["TANK", "DAMAGE"]],

  // EMEA (10)
  ["fragi", "Fragi", "Joona Laine", "FI", "EMEA", "OWWC", "2016-2018 OWWC", "FIN", "TANK", "Main Tank", ["reinhardt", "winston"], [], [75, 79, 71, 80, 74, 75], "Fragi"],
  ["zappis", "zappis", "Joonas Alakurtti", "FI", "EMEA", "OWWC", "2016-2018 OWWC", "FIN", "TANK", "Off Tank", ["dva", "zarya"], [], [71, 71, 72, 76, 73, 72], "Zappis"],
  ["nevix", "Nevix", "Andreas Karlsson", "SE", "EMEA", "OWWC", "2017-2019 OWWC", "SWE", "TANK", "Off Tank", ["dva", "sigma"], [], [76, 75, 76, 79, 77, 78], "Nevix"],
  ["snillo", "Snillo", "Simon Ekström", "SE", "EMEA", "OWWC", "2018 OWWC", "SWE", "DAMAGE", "Hitscan", ["tracer", "widowmaker"], [], [74, 73, 69, 72, 68, 70], "Snillo"],
  ["reinforce", "Reinforce", "Jonathan Larsson", "SE", "EMEA", "OWWC", "2016-2018 OWWC", "SWE", "TANK", "Main Tank", ["reinhardt", "winston"], [], [72, 74, 68, 76, 72, 73], "Reinforce"],
  ["knoxxx", "KnOxXx", "Jean-Louis Boyer", "FR", "EMEA", "OWWC", "2016-2017 OWWC", "FRA", "TANK", "Main Tank", ["winston", "reinhardt"], [], [72, 73, 70, 77, 70, 74], "KnOxXx"],
  ["nicogdh", "NiCOgdh", "Nicolas Moret", "FR", "EMEA", "OWWC", "2017-2019 OWWC", "FRA", "DAMAGE", "Flex DPS", ["genji", "mei", "echo"], [], [74, 73, 78, 76, 77, 74], "NiCOgdh"],
  ["fusions", "Fusions", "Cameron Bosworth", "GB", "EMEA", "OWWC", "2018-2019 OWWC", "GBR", "TANK", "Main Tank", ["reinhardt", "orisa"], [], [75, 79, 70, 82, 74, 75], "Fusions"],
  ["smex", "Smex", "Eoghan O'Neill", "GB", "EMEA", "OWWC", "2018-2019 OWWC", "GBR", "TANK", "Off Tank", ["dva", "zarya"], [], [68, 69, 67, 74, 68, 68], "Smex"],
  ["mikeya", "MikeyA", "Michael Adams", "GB", "EMEA", "OWWC", "2018 OWWC", "GBR", "DAMAGE", "Hitscan", ["widowmaker", "tracer"], [], [64, 64, 63, 67, 63, 64], "MikeyA"],

  // CN (6)
  ["fiveking", "Fiveking", "Chen Zhaoyu", "CN", "CN", "OWWC", "2017 OWWC", "CHN", "SUPPORT", "Main Support", ["lucio", "mercy"], [], [72, 72, 70, 76, 70, 72], "Fiveking"],
  ["freefeel", "Freefeel", "Xu Peixuan", "CN", "CN", "OWWC", "2017 OWWC", "CHN", "SUPPORT", "Flex Support", ["zenyatta", "ana"], [], [69, 68, 68, 72, 68, 68], "Freefeel"],
  ["yaoyao", "YaoYao", "Chen Yao", "CN", "CN", "OWWC", "2017 OWWC", "CHN", "TANK", "Off Tank", ["dva", "zarya"], [], [67, 66, 66, 71, 66, 68], "YaoYao"],
  ["mg", "MG", "Wu Dongjian", "CN", "CN", "OWWC", "2017 OWWC", "CHN", "TANK", "Off Tank", ["dva", "roadhog"], [], [65, 65, 64, 68, 65, 66], "MG"],
  ["undead", "Undead", "Fang Chao", "CN", "CN", "OWWC", "2017 OWWC", "CHN", "DAMAGE", "Hitscan", ["cassidy", "widowmaker"], [], [66, 65, 63, 65, 62, 64], "Undead"],
  ["roshan", "Roshan", "Jing Wenhao", "CN", "CN", "OWWC", "2017-2018 OWWC", "CHN", "TANK", "Main Tank", ["winston", "reinhardt"], [], [62, 62, 61, 66, 62, 62], "Roshan"],

  // APAC (7)
  ["aktm", "AKTM", "Yusuke", "JP", "APAC", "OWWC", "2017 OWWC", "JPN", "DAMAGE", "Hitscan", ["cassidy", "widowmaker"], [], [76, 78, 71, 74, 70, 72], "AKTM"],
  ["dep", "Dep", "Yuma Hashimoto", "JP", "APAC", "OWWC", "2018 OWWC", "JPN", "DAMAGE", "Hitscan", ["widowmaker", "tracer"], [], [77, 77, 72, 74, 72, 72], "Dep"],
  ["kenmohororo", "Kenmohororo", "Kenta", "JP", "APAC", "OWWC", "2018-2019 OWWC", "JPN", "TANK", "Off Tank", ["dva", "zarya"], [], [71, 70, 70, 74, 72, 68], "Kenmohororo"],
  ["sabagod", "Sabagod", "Shota", "JP", "APAC", "OWWC", "2018 OWWC", "JPN", "SUPPORT", "Flex Support", ["ana", "zenyatta"], [], [68, 67, 67, 71, 68, 66], "Sabagod"],
  ["claire", "Claire", "Takahiro", "JP", "APAC", "OWWC", "2017-2018 OWWC", "JPN", "SUPPORT", "Main Support", ["mercy", "lucio"], [], [65, 65, 64, 70, 66, 64], "Claire"],
  ["hus", "Hus", "Hussein", "AU", "APAC", "OWWC", "2018-2019 OWWC", "AUS", "DAMAGE", "Flex DPS", ["genji", "pharah", "tracer"], [], [70, 70, 70, 71, 71, 67], "Hus"],
  ["akraken", "Akraken", "Anthony", "AU", "APAC", "OWWC", "2018-2023 OWWC", "AUS", "SUPPORT", "Flex Support", ["ana", "zenyatta", "baptiste"], [], [72, 71, 71, 75, 75, 69], "Akraken"],
];

// Deterministic algorithmic OVR & rarity derivation (strictly capped at 92 OVR for CAREER cards).
function computeCareerCard(tuple) {
  const [
    rawId,
    handle,
    realName,
    country,
    region,
    era,
    seasonLabel,
    teamCode,
    primaryRole,
    subRole,
    signatureHeroes,
    synergyTeamIds,
    rawStats,
    liquipediaSlug,
    explicitEligible,
  ] = tuple;

  // Deduplicate canonical playerId for players who appear across eras
  const playerId = rawId
    .replace(/_owcs$/, "")
    .replace(/_emea$/, "")
    .replace(/_cn$/, "")
    .replace(/_owwc$/, "")
    .replace(/_usa$/, "")
    .replace(/_kr$/, "");

  const stats = rawStats.map((v) => Math.max(35, Math.min(92, Math.round(v))));
  // Weighted career OVR formula (mechanics + impact + synergy + flexibility + longevity + achievements)
  const weighted =
    stats[0] * 0.24 +
    stats[1] * 0.22 +
    stats[2] * 0.14 +
    stats[3] * 0.16 +
    stats[4] * 0.12 +
    stats[5] * 0.12;
  const ovr = Math.max(40, Math.min(92, Math.round(weighted)));

  let rarity = "N";
  if (ovr >= 88) rarity = "SSR";
  else if (ovr >= 80) rarity = "SR";
  else if (ovr >= 70) rarity = "R";

  const eligibleRoles =
    primaryRole === "FLEX"
      ? explicitEligible || ["DAMAGE", "SUPPORT"]
      : [primaryRole];

  return {
    id: `${rawId}@career-${era.toLowerCase()}`,
    playerId,
    handle,
    realName,
    country,
    region,
    era,
    seasonLabel,
    teamCode,
    primaryRole,
    eligibleRoles,
    subRole,
    signatureHeroes,
    synergyTeamIds,
    edition: "CAREER",
    rarity,
    ovr,
    stats,
    ratingSource: "algorithmic",
    liquipediaSlug,
  };
}

export const CAREER_CARDS = RAW_CAREER_TUPLES.map(computeCareerCard);
