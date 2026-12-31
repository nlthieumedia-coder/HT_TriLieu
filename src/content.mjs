export const modalities = { online: 'Trực tuyến', offline: 'Trực tiếp' };
export const languages = { vi: 'Tiếng Việt', en: 'Tiếng Anh' };
export const topics = {
  stress: 'Căng thẳng công việc',
  emotion: 'Cảm xúc và lo âu',
  relationships: 'Mối quan hệ',
  transitions: 'Thay đổi trong cuộc sống',
};
export const requestStates = {
  new: 'Mới', reviewing: 'Đang xử lý', confirmed: 'Đã xác nhận',
  completed: 'Đã diễn ra', no_show: 'Không tham dự', canceled: 'Đã hủy', closed: 'Đã đóng',
};
export const changeKinds = { reschedule: 'Đổi giờ hẹn', cancel: 'Hủy yêu cầu hoặc lịch hẹn' };
export const changeStates = { pending: 'Chờ điều phối xử lý', accepted: 'Đã chấp nhận', declined: 'Đã từ chối', closed: 'Đã đóng theo trạng thái lịch' };
export const queueLanes = {
  priority: 'Cần xử lý', overdue: 'Quá hạn', changes: 'Đổi hoặc hủy', soon: 'Sắp quá hạn',
  waiting: 'Chưa phản hồi', notices: 'Việc cần liên hệ', all: 'Tất cả',
};
export const sources = { direct: 'Trực tiếp / chưa rõ', expert: 'Giới thiệu từ chuyên gia', facebook: 'Facebook', zalo: 'Zalo', article: 'Bài viết' };

export const demoExperts = [
  {
    slug: 'an-nhien', name: 'An Nhiên', role: 'Hồ sơ tư vấn minh họa', topics: ['stress', 'emotion'],
    modalities: ['online'], languages: ['vi'], price: 450000, minutes: 50, open: true,
    summary: 'Minh họa cách giới thiệu một buổi trao đổi về áp lực công việc và cảm xúc.',
    credentials: 'Dữ liệu mẫu. Hồ sơ này không đại diện cho người hành nghề và không có thông tin chứng chỉ thật.',
  },
  {
    slug: 'minh-thu', name: 'Minh Thư', role: 'Hồ sơ tư vấn minh họa', topics: ['relationships', 'transitions'],
    modalities: ['online'], languages: ['vi', 'en'], price: 550000, minutes: 50, open: true,
    summary: 'Minh họa hồ sơ dành cho người muốn trao đổi về các mối quan hệ và thay đổi trong cuộc sống.',
    credentials: 'Dữ liệu mẫu. Hồ sơ này không đại diện cho người hành nghề và không có thông tin chứng chỉ thật.',
  },
  {
    slug: 'gia-han', name: 'Gia Hân', role: 'Hồ sơ tư vấn minh họa', topics: ['emotion', 'stress'],
    modalities: ['online', 'offline'], languages: ['vi'], price: 500000, minutes: 45, open: false,
    summary: 'Minh họa một hồ sơ có nhiều hình thức gặp và đang tạm dừng tiếp nhận lịch mới.',
    credentials: 'Dữ liệu mẫu. Hồ sơ này không đại diện cho người hành nghề và không có thông tin chứng chỉ thật.',
  },
];

export const steps = [
  ['Xem hồ sơ và chi phí', 'So sánh lĩnh vực, thời lượng và hình thức gặp trước khi chọn.'],
  ['Gửi yêu cầu hẹn', 'Chọn cách gặp và để lại một phương thức liên hệ để được phản hồi.'],
  ['Nhận xác nhận', 'Điều phối liên hệ để thống nhất thời gian và cách tham gia buổi đầu.'],
];

export const articles = [
  {
    slug: 'buoi-tu-van-dau-tien', category: 'Buổi đầu', reading: '3 phút',
    title: 'Buổi tư vấn tâm lý đầu tiên diễn ra thế nào?',
    description: 'Những điều bạn có thể hỏi trước buổi gặp và cách chuẩn bị theo nhịp của mình.',
    sections: [
      ['Trước buổi gặp', 'Xác nhận thời gian, phí, thời lượng và hình thức với điều phối. Nếu gặp trực tuyến, chuẩn bị một nơi bạn thấy đủ riêng tư và thử kết nối trước khi bắt đầu.'],
      ['Khi bắt đầu', 'Bạn có thể hỏi chuyên gia về cách họ làm việc, những thông tin cần chia sẻ và cách buổi gặp được sắp xếp. Nếu chưa sẵn sàng nói về một chủ đề, bạn có thể báo trước.'],
      ['Trước khi kết thúc', 'Hỏi về bước tiếp theo, cách nhận thông tin sau buổi gặp và cách đổi lịch nếu cần. Bạn có thể ghi lại vài câu hỏi để tiện trao đổi lần sau.'],
    ],
  },
  {
    slug: 'cach-chon-chuyen-gia', category: 'Chọn chuyên gia', reading: '3 phút',
    title: 'Cách chọn chuyên gia tâm lý phù hợp',
    description: 'Một số câu hỏi giúp bạn so sánh hồ sơ trước khi gửi yêu cầu hẹn.',
    sections: [
      ['Bắt đầu từ điều bạn cần', 'Xem lĩnh vực chuyên gia từng làm việc, ngôn ngữ, hình thức gặp và khung giờ. Bạn có thể chọn 1–2 hồ sơ để đọc kỹ hơn.'],
      ['Kiểm tra thông tin công khai', 'Đọc phần đào tạo, phạm vi hỗ trợ và điều kiện buổi gặp. Hỏi đơn vị vận hành nếu thông tin về chuyên môn, giá hoặc cách đổi lịch còn chưa rõ.'],
      ['Trao đổi về kỳ vọng', 'Trước khi đặt hẹn, bạn có thể hỏi chuyên gia về cách họ thường bắt đầu, nội dung có thể trao đổi và thông tin cần chuẩn bị.'],
    ],
  },
  {
    slug: 'chi-phi-tu-van-online', category: 'Chi phí', reading: '2 phút',
    title: 'Tư vấn tâm lý online có chi phí bao nhiêu?',
    description: 'Cách đọc mức phí theo buổi và những mục cần xác nhận trước khi đặt.',
    sections: [
      ['Đọc giá cùng thời lượng', 'So sánh mức phí được công bố theo buổi cùng thời lượng. Hồ sơ chuyên gia là nơi kiểm tra giá và hình thức đang được công bố trên Trị Liệu.'],
      ['Xác nhận khi chốt lịch', 'Hỏi tổng chi phí, cách thanh toán và thời hạn đổi hoặc hủy. Nếu giá phụ thuộc hình thức gặp, xác nhận mức áp dụng cho lịch của mình.'],
      ['Tính theo khả năng của bạn', 'Bạn có thể nêu khoảng ngân sách khi trao đổi với điều phối để biết có hồ sơ nào phù hợp với nhu cầu và lịch hiện tại hay không.'],
    ],
  },
];

export const faqs = [
  ['Tôi có cần tài khoản để xem hoặc gửi yêu cầu hẹn?', 'Bạn có thể xem hồ sơ, giá và gửi yêu cầu bằng một phương thức liên hệ. Điều phối sẽ hướng dẫn thêm nếu có bước tiếp nhận cần xác thực.'],
  ['Gửi yêu cầu có giữ chỗ ngay không?', 'Điều phối sẽ liên hệ để xác nhận chuyên gia, giờ và hình thức. Lịch có hiệu lực sau khi bạn nhận được xác nhận.'],
  ['Tôi cần chuẩn bị gì?', 'Bạn có thể chuẩn bị câu hỏi muốn trao đổi, kiểm tra thiết bị nếu gặp trực tuyến và chọn không gian phù hợp. Điều phối sẽ gửi thông tin cần thiết khi chốt lịch.'],
  ['Đổi hoặc hủy lịch bằng cách nào?', 'Dùng kênh liên hệ trong thông tin xác nhận và cung cấp mã yêu cầu. Hỏi điều phối về thời hạn và các điều kiện áp dụng trước khi chốt lịch.'],
];
