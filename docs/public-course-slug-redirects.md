# Public course URL redirects

These redirects are preview-only until this branch is merged. The database course key is unchanged, so existing enrollments stay on the same class. The old URL still opens that same class.

| Stored slug (database key) | What the class actually is | New public URL | Redirect |
| --- | --- | --- | --- |
| `hsinchu-beginner-tuesday` | 2026Q4 週四新莊初階班 | `/courses/xinzhuang-beginner-thursday` | 301 from `/courses/hsinchu-beginner-tuesday` |
| `zhubei-night-run-monday-3` | 2026 好運跑班 X 混合訓練（週二、新竹市） | `/courses/hsinchu-mixed-training-tuesday` | 301 from `/courses/zhubei-night-run-monday-3` |
| `hsinchu-beginner-tuesday-2` | 2026Q4 週二竹市初階班 | unchanged | none |

`/courses/hsinchu-beginner-tuesday` is not redirected to the Hsinchu Tuesday class. That would send current Xinzhuang bookmarks to the wrong class.

Public template identity:

- 新莊 uses `xinzhuang-beginner-thursday` instead of the Hsinchu beginner template.
- 混合訓練 uses `hsinchu-mixed-training-tuesday` instead of `zhubei-night-run-monday`.
- 週二竹市初階班 keeps `hsinchu-beginner-tuesday`.

Clock times are not part of this change.
