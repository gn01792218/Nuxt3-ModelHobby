export declare interface ModelFinishInfo {
  id: number;
  title: string;
  finished_date: Date;
  description: string;
  process_imgs: string[];
  gallery: string[];
  videos?: string[]; //YouTube 影片 ID
}
export declare interface CreateFinishInfoRequest {
  title: string;
  finished_date: Date | null;
  description: string;
  process_imgs: string[];
  gallery: string[];
  videos?: string[]; //YouTube 影片 ID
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
  purchaseInfoIds?: number[]; //對應的購買紀錄（一對多）；沒帶代表不更動對應
}
