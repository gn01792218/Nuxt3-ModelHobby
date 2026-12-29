export declare interface ModelFinishInfo {
  id: number;
  title: string;
  finished_date: Date;
  description: string;
  process_imgs: string[];
  gallery: string[];
  videos?: string[]; //YouTube 影片 ID
  creatorId?: number | null; //作者頻道
  authorName?: string | null; //沒有頻道的作者名稱；兩個都沒有時顯示預設頻道
}
export declare interface CreateFinishInfoRequest {
  title: string;
  finished_date: Date | null;
  description: string;
  process_imgs: string[];
  gallery: string[];
  videos?: string[]; //YouTube 影片 ID
  creatorId?: number | null;
  authorName?: string | null;
  purchaseInfoIds?: number[]; //對應的購買紀錄（一對多）；沒帶代表不更動對應
}
export declare interface UpdateFinishInfoRequest {
  id:number
  title: string;
  finished_date: Date;
  description: string;
  process_imgs: string[];
  gallery: string[];
  videos?: string[]; //YouTube 影片 ID
  creatorId?: number | null;
  authorName?: string | null;
  purchaseInfoIds?: number[]; //對應的購買紀錄（一對多）；沒帶代表不更動對應
}
