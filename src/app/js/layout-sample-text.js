/* Kho chữ mẫu tiếng Việt cho tính năng Dàn trang tự động (port từ SCCTLM_Vector). */
(function (root) {
    'use strict';

    var GROUPS = [
        { id: 'vietnam', name: 'Việt Nam', weight: 55, items: [
            { t: 'Hạ Long, nơi rồng đáp xuống biển', s: 'Gần hai nghìn hòn đảo đá vôi nhô lên giữa làn nước xanh ngọc, một di sản thiên nhiên thế giới của Việt Nam.', c: 'Vịnh Hạ Long lúc bình minh' },
            { t: 'Phố cổ Hội An lên đèn', s: 'Mái ngói rêu phong, đèn lồng đủ màu và dòng Hoài lặng lẽ, nơi thời gian như đi chậm lại.', c: 'Đèn lồng phố Hội' },
            { t: 'Tràng An, non nước hữu tình', s: 'Thuyền nan len qua những hang đá, hai bên là núi non và đồng lúa của đất cố đô Hoa Lư.', c: 'Bến thuyền Tràng An' },
            { t: 'Mù Cang Chải mùa lúa chín', s: 'Những thửa ruộng bậc thang vàng óng ôm lấy sườn núi, bức tranh do bao thế hệ người Mông vẽ nên.', c: 'Ruộng bậc thang mùa vàng' },
            { t: 'Non xanh nước biếc như tranh hoạ đồ', s: '"Đường vô xứ Nghệ quanh quanh / Non xanh nước biếc như tranh hoạ đồ." — ca dao', c: 'Đường vô xứ Nghệ' },
            { t: 'Mã Pí Lèng, con đèo giữa mây', s: 'Dưới vực sâu là dòng Nho Quế xanh như một sợi chỉ, trên cao là cao nguyên đá Đồng Văn.', c: 'Sông Nho Quế từ đỉnh đèo' },
            { t: 'Một bát phở, cả buổi sáng Hà Nội', s: 'Nước dùng trong veo ninh từ xương, bánh phở mềm, thêm lát chanh, chút ớt là đủ bắt đầu ngày mới.', c: 'Phở bò gánh đầu ngõ' },
            { t: 'Bánh mì, ổ nhỏ chuyện lớn', s: 'Vỏ giòn rụm, nhân pate, chả, rau thơm và chút nước sốt: món ăn đường phố đi khắp thế giới.', c: 'Xe bánh mì vỉa hè' },
            { t: 'Cà phê trứng, ngọt như lời mời', s: 'Lớp kem trứng đánh bông béo ngậy phủ trên cà phê đậm, một cách uống rất riêng của phố cổ.', c: 'Cà phê trứng phố cổ' },
            { t: 'Áo dài, nét duyên không tuổi', s: 'Tà áo mềm mại bay trong gió, vừa kín đáo vừa thanh thoát, hình ảnh quen thuộc của người phụ nữ Việt.', c: 'Tà áo dài ngày Tết' }
        ] },
        { id: 'phutho', name: 'Phú Thọ', weight: 14, items: [
            { t: 'Nhớ ngày giỗ Tổ mùng mười tháng ba', s: '"Dù ai đi ngược về xuôi / Nhớ ngày giỗ Tổ mùng mười tháng ba." — ca dao', c: 'Đền Hùng, núi Nghĩa Lĩnh' },
            { t: 'Phú Thọ, đất Tổ Vua Hùng', s: 'Nơi khởi nguồn của nhà nước Văn Lang, nơi mỗi người Việt đều có một chốn để trở về.', c: 'Đường lên Đền Thượng' },
            { t: 'Hát Xoan, câu hát cửa đình', s: 'Làn điệu cổ của vùng đất Tổ, được UNESCO ghi danh là di sản văn hoá phi vật thể của nhân loại.', c: 'Phường Xoan bên sân đình' },
            { t: 'Đồi chè Long Cốc, sóng xanh trên núi', s: 'Hàng trăm quả đồi chè nối nhau như những chiếc bát úp, đẹp nhất lúc sương sớm còn vương.', c: 'Đồi chè Long Cốc, Tân Sơn' }
        ] },
        { id: 'designer', name: 'Nghề design', weight: 16, items: [
            { t: 'Logo to lên, nhưng nhỏ lại một chút', s: 'Làm dâu trăm họ là nghề của chúng ta. Hít thở, mở file mới, lưới vẫn ở đây chờ bạn.', c: 'banner_final_final_v7.psd' },
            { t: 'Cứ căn lề, đời sẽ thẳng hàng', s: 'Deadline có thể lệch, khách có thể đổi ý, nhưng gutter thì lúc nào cũng đều.', c: 'Một lưới 12 cột đáng tin cậy' },
            { t: 'Thêm chút "wow" nữa em ơi', s: 'Không sao, "wow" nằm ở khoảng trắng. Bớt một thứ, thêm một khoảng thở, thế là wow.', c: 'Khoảng trắng cũng là thiết kế' },
            { t: 'Sửa lần cuối, thật sự là lần cuối', s: 'Lưu thành bản mới, đặt tên có ngày tháng, và nhớ: Ctrl+S là người bạn tốt nhất của bạn.', c: 'Ctrl + S, Ctrl + S, Ctrl + S' },
            { t: 'Ngồi im, để lưới lo', s: 'Chọn một lưới, bấm một nút, uống ngụm cà phê. Việc căn hàng để SCCTLM Foto làm.', c: 'Designer và tách cà phê' }
        ] },
        { id: 'viral', name: 'Viral', weight: 15, items: [
            { t: 'Nếu cả đời không rực rỡ thì sao?', s: 'Thì vẫn căn lề cho đẹp. Không phải bản thiết kế nào cũng cần neon, có những bản chỉ cần đúng lưới.', c: 'Một layout rất bình yên' },
            { t: 'Khá niche.', s: 'Lời nhận xét của khách sau khi xem bộ nhận diện dùng font serif cổ điển và 80% khoảng trắng.', c: 'Moodboard "khá niche"' },
            { t: 'Cổ điển, tôn trọng.', s: 'Lề chuẩn tỉ lệ, chữ rõ ràng, khoảng trắng rộng. Có những thứ không bao giờ lỗi mốt.', c: 'Trang bố cục chuẩn mực' },
            { t: 'Nghèo cho sạch, rách cho slay.', s: 'File ít layer nhưng đặt tên đàng hoàng, lưới đơn giản nhưng căn đúng từng pixel.', c: 'Layers panel gọn gàng' },
            { t: 'Đủ wow rồi.', s: 'Câu mọi designer muốn nghe sau bản sửa thứ năm. Nếu chưa wow, hãy thử bớt đi một thứ.', c: 'Bản được duyệt' }
        ] }
    ];

    var last = null;
    function pick(rand) {
        rand = rand || Math.random;
        var total = 0;
        var i, r, g, item;
        for (i = 0; i < GROUPS.length; i += 1) total += GROUPS[i].weight;
        for (var tries = 0; tries < 5; tries += 1) {
            r = rand() * total;
            for (i = 0; i < GROUPS.length; i += 1) { r -= GROUPS[i].weight; if (r < 0) break; }
            g = GROUPS[Math.min(i, GROUPS.length - 1)];
            item = g.items[Math.floor(rand() * g.items.length)];
            if (item !== last) break;
        }
        last = item;
        return { group: g.id, groupName: g.name, title: item.t, sapo: item.s, caption: item.c };
    }

    root.ChuMau = { GROUPS: GROUPS, pick: pick };
    if (typeof module === 'object' && module && module.exports) module.exports = root.ChuMau;
}(typeof window !== 'undefined' ? window : globalThis));
